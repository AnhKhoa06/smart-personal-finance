import crypto from 'node:crypto';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { GpmPay } from '@gpmpay/sdk';
import { Repository } from 'typeorm';
import { Wallet } from '../wallets/wallet.entity';

const GPMPAY_API_BASE = 'https://api.gpmpay.com/api/v1';
const GPMPAY_CONSENT_URL = 'https://app.gpmpay.com/oauth/consent';
const OAUTH_SCOPES = 'bank-accounts:read webhooks:manage';
const SESSION_TTL_MS = 10 * 60_000;

type OAuthSession = {
  userId: number;
  codeVerifier: string;
  expiresAt: number;
};

function base64Url(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

@Injectable()
export class GpmPayOAuthService {
  private readonly logger = new Logger(GpmPayOAuthService.name);
  private readonly sessions = new Map<string, OAuthSession>();
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly redirectUri?: string;
  private readonly webhookUrl?: string;
  private readonly frontendUrl: string;

  constructor(
    config: ConfigService,
    @InjectRepository(Wallet)
    private readonly walletsRepo: Repository<Wallet>,
  ) {
    this.clientId = config.get<string>('GPMPAY_CLIENT_ID')?.trim() || undefined;
    this.clientSecret =
      config.get<string>('GPMPAY_CLIENT_SECRET')?.trim() || undefined;
    this.redirectUri =
      config.get<string>('GPMPAY_REDIRECT_URI')?.trim() || undefined;
    this.webhookUrl =
      config.get<string>('GPMPAY_WEBHOOK_URL')?.trim() || undefined;
    this.frontendUrl = (
      config.get<string>('FRONTEND_URL')?.trim() || 'http://localhost:5173'
    ).replace(/\/+$/, '');
  }

  private isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret && this.redirectUri);
  }

  private resolveWebhookBaseUrl(): string | null {
    if (this.webhookUrl) {
      try {
        const u = new URL(this.webhookUrl);
        return `${u.origin}${u.pathname}`.replace(/\/+$/, '');
      } catch {
        return this.webhookUrl.split('?')[0].replace(/\/+$/, '');
      }
    }
    if (this.redirectUri) {
      try {
        const u = new URL(this.redirectUri);
        return `${u.origin}/api/webhooks/gpmpay`;
      } catch {
        return null;
      }
    }
    return null;
  }

  getStatus() {
    return {
      configured: this.isConfigured(),
      webhookUrl: this.resolveWebhookBaseUrl(),
    };
  }

  startAuth(userId: number): { consentUrl: string } {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Tính năng kết nối GPMPay OAuth2 chưa được cấu hình trên server',
      );
    }

    this.pruneExpiredSessions();

    const state = base64Url(crypto.randomBytes(24));
    const codeVerifier = base64Url(crypto.randomBytes(48));
    const codeChallenge = base64Url(
      crypto.createHash('sha256').update(codeVerifier).digest(),
    );

    this.sessions.set(state, {
      userId,
      codeVerifier,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId!,
      redirect_uri: this.redirectUri!,
      scope: OAUTH_SCOPES,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    return { consentUrl: `${GPMPAY_CONSENT_URL}?${params.toString()}` };
  }

  async handleCallback(query: {
    code?: string;
    state?: string;
    error?: string;
  }): Promise<string> {
    const walletsPage = `${this.frontendUrl}/wallets`;

    if (query.error) {
      return `${walletsPage}?gpmpay=error&reason=${encodeURIComponent(query.error)}`;
    }

    const incomingState = query.state?.trim() ?? '';
    const session = this.consumeSession(incomingState);
    if (!session) {
      return `${walletsPage}?gpmpay=error&reason=invalid_state`;
    }

    const code = query.code?.trim();
    if (!code) {
      return `${walletsPage}?gpmpay=error&reason=missing_code`;
    }

    try {
      const tokenRes = await this.postOAuth<{ access_token?: string }>(
        'oauth/token',
        {
          grant_type: 'authorization_code',
          code,
          redirect_uri: this.redirectUri,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          code_verifier: session.codeVerifier,
        },
      );

      if (!tokenRes.access_token) {
        return `${walletsPage}?gpmpay=error&reason=missing_access_token`;
      }

      const apiTokenRes = await this.postOAuth<{ apiToken?: string }>(
        'oauth/api-token',
        {},
        tokenRes.access_token,
      );

      if (!apiTokenRes.apiToken) {
        return `${walletsPage}?gpmpay=error&reason=missing_api_token`;
      }

      const client = new GpmPay({ apiToken: apiTokenRes.apiToken });
      const accountsPage = await client.bankAccounts.list({
        status: 'ACTIVE',
        limit: 50,
      });
      const accounts = accountsPage.data ?? [];

      if (accounts.length === 0) {
        return `${walletsPage}?gpmpay=empty`;
      }

      const webhookBaseUrl = this.resolveWebhookBaseUrl();
      let existingWebhooks: Awaited<
        ReturnType<typeof client.webhookSettings.list>
      >['data'] = [];
      if (webhookBaseUrl) {
        try {
          const page = await client.webhookSettings.list({
            driver: 'HTTP',
            limit: 50,
          });
          existingWebhooks = page.data ?? [];
        } catch (err) {
          this.logger.warn(
            `Không lấy được danh sách webhook hiện có: ${err instanceof Error ? err.message : 'unknown'}`,
          );
        }
      }

      let syncedCount = 0;
      let webhookWarning = false;

      for (const acc of accounts) {
        const accountNumber = acc.accountNumber.trim().replace(/\s+/g, '');
        if (!accountNumber) continue;

        const bankCode = acc.bank?.code?.trim().toUpperCase() || null;
        const shortName = acc.bank?.shortName?.trim() || bankCode || 'Ngân hàng';

        let wallet = await this.walletsRepo.findOne({
          where: {
            userId: session.userId,
            type: 'bank',
            bankAccountNumber: accountNumber,
          },
        });

        const secret = crypto.randomBytes(32).toString('hex');

        if (!wallet) {
          const uniqueName = await this.pickUniqueWalletName(
            session.userId,
            `${shortName} ${accountNumber.slice(-4)}`,
          );
          wallet = this.walletsRepo.create({
            userId: session.userId,
            name: uniqueName,
            type: 'bank',
            bankCode,
            bankAccountNumber: accountNumber,
            autoSyncEnabled: true,
            webhookSecret: secret,
            balance: 0,
          });
        } else {
          wallet.bankCode = bankCode ?? wallet.bankCode;
          wallet.autoSyncEnabled = true;
          wallet.webhookSecret = secret;
        }

        wallet = await this.walletsRepo.save(wallet);
        syncedCount += 1;

        if (webhookBaseUrl) {
          const targetUrl = `${webhookBaseUrl}?w=${wallet.id}`;
          try {
            const matched = existingWebhooks.find((w) => w.url === targetUrl);
            if (matched) {
              await client.webhookSettings.update(matched.id, {
                url: targetUrl,
                isActive: true,
                authorizationType: 'HMAC',
                authorizationSecret: secret,
                scope: 'SPECIFIC',
                bankAccountIds: [acc.id],
              });
            } else {
              await client.webhookSettings.createHmacEndpoint({
                url: targetUrl,
                name: `Finance Smart (${shortName} ${accountNumber.slice(-4)})`,
                scope: 'SPECIFIC',
                bankAccountIds: [acc.id],
                secret,
              });
            }
          } catch (err) {
            webhookWarning = true;
            this.logger.warn(
              `Đăng ký webhook GPMPay thất bại cho ví ${wallet.id} (${targetUrl}): ${err instanceof Error ? err.message : 'unknown'}`,
            );
          }
        } else {
          webhookWarning = true;
        }
      }

      if (webhookWarning) {
        return `${walletsPage}?gpmpay=partial&count=${syncedCount}`;
      }
      return `${walletsPage}?gpmpay=connected&count=${syncedCount}`;
    } catch (err) {
      this.logger.warn(
        `GPMPay OAuth callback thất bại: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      return `${walletsPage}?gpmpay=error&reason=oauth_exchange_failed`;
    }
  }

  private consumeSession(incomingState: string): OAuthSession | null {
    this.pruneExpiredSessions();
    if (!incomingState) return null;

    let matchedKey: string | null = null;
    for (const key of this.sessions.keys()) {
      if (safeEqual(key, incomingState)) {
        matchedKey = key;
        break;
      }
    }
    if (!matchedKey) return null;

    const session = this.sessions.get(matchedKey) ?? null;
    this.sessions.delete(matchedKey);
    if (!session || session.expiresAt < Date.now()) return null;
    return session;
  }

  private pruneExpiredSessions() {
    const now = Date.now();
    for (const [k, v] of this.sessions.entries()) {
      if (v.expiresAt < now) this.sessions.delete(k);
    }
  }

  private async pickUniqueWalletName(
    userId: number,
    baseName: string,
  ): Promise<string> {
    const existing = await this.walletsRepo.find({
      where: { userId },
      select: { name: true },
    });
    const names = new Set(existing.map((w) => w.name.toLowerCase()));
    if (!names.has(baseName.toLowerCase())) return baseName;
    for (let i = 2; i <= 20; i++) {
      const candidate = `${baseName} (${i})`;
      if (!names.has(candidate.toLowerCase())) return candidate;
    }
    return `${baseName} ${Date.now().toString().slice(-4)}`;
  }

  private async postOAuth<T>(
    path: string,
    body: Record<string, unknown>,
    bearer?: string,
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (bearer) headers.Authorization = `Bearer ${bearer}`;

    const res = await fetch(`${GPMPAY_API_BASE}/${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

    const json = (await res.json().catch(() => ({}))) as {
      data?: T;
      error?: string;
      error_description?: string;
      message?: string;
    };

    if (!res.ok) {
      throw new Error(
        json.error_description ??
          json.error ??
          json.message ??
          `HTTP ${res.status}`,
      );
    }

    return (json.data ?? json) as T;
  }
}
