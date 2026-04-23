import jwt from 'jsonwebtoken';
import Shop from '../models/Shop.js';
import { AppError } from './error.js';
export async function requireSession(req, _res, next) {
  try {
    const header = req.get('Authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new AppError('no_token','Missing session token',401);
    const decoded = jwt.verify(token,process.env.SHOPIFY_API_SECRET,{ algorithms:['HS256'] });
    const shop = decoded.dest?.replace(/^https?:\/\//,'');
    if (!shop) throw new AppError('bad_token','Invalid token dest',401);
    const shopDoc = await Shop.findOne({ shop });
    if (!shopDoc) throw new AppError('shop_not_installed','Shop not installed',401);
    req.shopDoc=shopDoc; req.shop=shop; next();
  } catch(e) { next(e); }
}
