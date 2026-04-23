import crypto from 'node:crypto';

// Verifies Shopify webhook HMAC using the raw body captured in middleware/rawBody.js.
export function verifyShopifyHmac(req, res, next) {
  const hmac = req.get('X-Shopify-Hmac-Sha256');
  const shop = req.get('X-Shopify-Shop-Domain');
  const topic = req.get('X-Shopify-Topic');
  if (!hmac || !shop || !topic || !req.rawBody) {
    return res.status(401).json({ error: 'missing_headers' });
  }
  const digest = crypto
    .createHmac('sha256', process.env.SHOPIFY_API_SECRET)
    .update(req.rawBody)
    .digest('base64');
  const a = Buffer.from(digest);
  const b = Buffer.from(hmac);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'invalid_hmac' });
  }
  req.shopify = { shop, topic };
  // parse body for downstream handlers
  try { req.body = JSON.parse(req.rawBody.toString('utf8')); } catch { req.body = {}; }
  next();
}
