import crypto from 'node:crypto';
import { customAlphabet } from 'nanoid';
import { env } from '../config/env.js';
const nano=customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz',22);
export function createReviewToken(){
  const raw=nano(),sig=crypto.createHmac('sha256',env.REVIEW_LINK_SECRET).update(raw).digest('base64url').slice(0,16);
  return { token:raw,signed:`${raw}.${sig}` };
}
export function verifyReviewToken(signed=''){
  const [raw,sig]=signed.split('.'); if(!raw||!sig)return null;
  const exp=crypto.createHmac('sha256',env.REVIEW_LINK_SECRET).update(raw).digest('base64url').slice(0,16);
  try{ if(!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(exp)))return null; }catch{ return null; }
  return raw;
}
