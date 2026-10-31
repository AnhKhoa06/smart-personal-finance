import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

@Injectable()
export class GoogleAuthService {
  private readonly clientId: string;
  private readonly client: OAuth2Client;

  constructor(config: ConfigService) {
    this.clientId = config.get<string>('GOOGLE_CLIENT_ID') ?? '';
    this.client = new OAuth2Client(this.clientId);
  }

  async verify(credential: string) {
    if (!this.clientId)
      throw new ServiceUnavailableException('Chưa cấu hình đăng nhập Google');
    try {
      const ticket = await this.client.verifyIdToken({
        idToken: credential,
        audience: this.clientId,
      });
      const p = ticket.getPayload();
      if (!p?.sub || !p.email || !p.email_verified) throw new Error('invalid');
      return {
        sub: p.sub,
        email: p.email.toLowerCase(),
        name: p.name ?? '',
        picture: p.picture ?? null,
      };
    } catch {
      throw new UnauthorizedException('Không xác minh được tài khoản Google');
    }
  }
}
