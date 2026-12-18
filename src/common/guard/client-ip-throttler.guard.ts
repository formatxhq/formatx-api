import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import type { Request } from 'express';
import { apiException } from '../filter/api-exception.filter.js';

@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Request): Promise<string> {
    const cloudflareIp = req.headers['cf-connecting-ip'];
    const ip = (Array.isArray(cloudflareIp) ? cloudflareIp[0] : cloudflareIp) ?? req.ip ?? 'unknown';
    return Promise.resolve(ip);
  }

  protected override throwThrottlingException(
    _context: ExecutionContext,
    { timeToBlockExpire }: ThrottlerLimitDetail,
  ): Promise<void> {
    return Promise.reject(
      apiException({ statusCode: 429, code: 'too_many_requests', retryAfterSeconds: Math.max(0, timeToBlockExpire) }),
    );
  }
}
