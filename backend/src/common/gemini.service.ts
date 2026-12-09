import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_TIMEOUT_MS = 8000;

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

export type GeminiImagePart = {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string;
};

export type GeminiJsonOptions = {
  systemPrompt: string;
  userPrompt: string;
  image?: GeminiImagePart;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
};

/**
 * Client dùng chung gọi Gemini REST API và ép kiểu JSON an toàn.
 * Luôn trả về null khi chưa cấu hình hoặc có lỗi mạng/hạn mức để không làm gián đoạn luồng chính.
 */
@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly apiKey?: string;
  private readonly model?: string;

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('GEMINI_API_KEY') || undefined;
    this.model = config.get<string>('GEMINI_MODEL') || undefined;
    if (!this.apiKey || !this.model) {
      this.logger.warn(
        'Chưa cấu hình GEMINI_API_KEY / GEMINI_MODEL: các tính năng AI đang tắt',
      );
    }
  }

  get enabled() {
    return Boolean(this.apiKey && this.model);
  }

  async generateJson<T>(opts: GeminiJsonOptions): Promise<T | null> {
    if (!this.enabled) return null;
    const parts: Record<string, unknown>[] = [{ text: opts.userPrompt }];
    if (opts.image) {
      parts.push({
        inlineData: {
          mimeType: opts.image.mimeType,
          data: opts.image.data,
        },
      });
    }
    try {
      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: opts.systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: opts.temperature ?? 0.2,
          responseMimeType: 'application/json',
          maxOutputTokens: opts.maxOutputTokens ?? 512,
        },
      });
      const callApi = () =>
        fetch(`${ENDPOINT}/${this.model}:generateContent`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey!,
          },
          signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS),
          body,
        });

      let res = await callApi();
      // Thử lại 1 lần nếu server Gemini quá tải tạm thời (HTTP 503)
      if (res.status === 503) {
        await new Promise((r) => setTimeout(r, 600));
        res = await callApi();
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = (await res.json()) as GeminiResponse;
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch (error) {
      this.logger.warn(
        `Gọi Gemini thất bại: ${error instanceof Error ? error.message : 'lỗi không rõ'}`,
      );
      return null;
    }
  }
}
