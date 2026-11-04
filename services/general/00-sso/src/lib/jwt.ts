import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface JwtPayload {
  sub: number;
  roles: string[];
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(
    { sub: payload.sub, roles: payload.roles },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions
  );
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload & {
    sub: number;
    roles: string[];
  };
  return {
    sub: decoded.sub,
    roles: Array.isArray(decoded.roles) ? decoded.roles : [],
  };
}

/** حداکثر عمر cookie بر اساس JWT_EXPIRES_IN (میلی‌ثانیه). */
export function getCookieMaxAgeMs(): number {
  const s = JWT_EXPIRES_IN.trim().toLowerCase();
  const match = s.match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000; // پیش‌فرض ۷ روز
  const n = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return n * (multipliers[unit] ?? 86400000);
}
