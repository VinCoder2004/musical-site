import { createHmac, timingSafeEqual } from 'node:crypto';

export const SSO_ISSUER = 'szkc-portal';
export const SSO_AUDIENCE = 'szkc-musical';

export type SsoClaims = {
  sub: string; // Mongo admin id
  email: string;
  name: string;
  jti: string;
};

const b64 = (s: string) => Buffer.from(s, 'base64url');

/** Verifies an HS256 token signed by the SZKC portal. Returns null for ANY problem. */
export function verifySsoToken(token: string | null): SsoClaims | null {
  const secret = process.env.MUSICAL_SSO_SECRET;
  if (!token || !secret || secret.length < 32) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;

  try {
    const header = JSON.parse(b64(h).toString('utf8'));
    if (header.alg !== 'HS256') return null;

    const expected = createHmac('sha256', secret).update(`${h}.${p}`).digest();
    const given = b64(s);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

    const c = JSON.parse(b64(p).toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (c.iss !== SSO_ISSUER || c.aud !== SSO_AUDIENCE || c.dept !== 'musical') return null;
    if (typeof c.exp !== 'number' || c.exp < now || typeof c.iat !== 'number' || c.iat > now + 30) return null;
    if (c.exp - c.iat > 120) return null; // refuse long-lived tokens
    if (typeof c.sub !== 'string' || typeof c.jti !== 'string' || typeof c.email !== 'string') return null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) || c.email.length > 254) return null;

    return {
      sub: c.sub,
      email: c.email.trim().toLowerCase(),
      name: String(c.name ?? '').trim().slice(0, 100) || c.email,
      jti: c.jti,
    };
  } catch {
    return null;
  }
}
