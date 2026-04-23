import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
export function requireShop(req, res, next) {
  const h = req.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'missing_token' });
  try {
    const payload = jwt.verify(token, env.SHOPIFY_API_SECRET, { algorithms: ['HS256'] });
    const dest = new URL(payload.dest);
    req.shopDomain = dest.hostname;
    req.session = payload;
    next();
  } catch { res.status(401).json({ error: 'bad_token' }); }
}
