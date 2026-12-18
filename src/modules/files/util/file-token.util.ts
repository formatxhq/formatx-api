import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export function createFileToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashFileToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function fileTokenMatches(token: string | undefined, storedHash: string): boolean {
  if (!token || !storedHash) return false;
  const given = Buffer.from(hashFileToken(token), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return given.length === stored.length && timingSafeEqual(given, stored);
}
