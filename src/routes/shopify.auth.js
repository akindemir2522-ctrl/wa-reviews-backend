import { Router } from 'express';
import crypto from 'node:crypto';
import axios from 'axios';
import { env } from '../config/env.js';
import { Shop } from '../models/Shop.js';
import { registerWebhooks } from '../services/shopify.js';

const router = Router();

/** Begin install: /auth?shop=xxx.myshopify.com */
router.get('/', (req, res) => {
  const { shop } = req.query;
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(shop || '')) return res.status(400).send('bad shop');
  const state = crypto.randomBytes(16).toString('hex');
  res.cookie('oauth_state', state, { httpOnly: true, sameSite: 'lax', secure: true });
  const redirect = `${env.APP_URL}/auth/callback`;
  const url = `https://${shop}/admin/oauth/authorize?client_id=${env.SHOPIFY_API_KEY}&scope=${env.SHOPIFY_SCOPES}&redirect_uri=${encodeURIComponent(redirect)}&state=${state}`;
  res.redirect(url);
});

router.get('/callback', async (req, res) => {
  const { shop, code, hmac, state } = req.query;
  // HMAC validation
  const message = Object.keys(req.query)
    .filter((k) => k !== 'hmac' && k !== 'signature')
    .sort()
    .map((k) => `${k}=${req.query[k]}`)
    .join('&');
  const digest = crypto.createHmac('sha256', env.SHOPIFY_API_SECRET).update(message).digest('hex');
  if (digest !== hmac) return res.status(400).send('bad hmac');
  if (req.cookies?.oauth_state && req.cookies.oauth_state !== state) return res.status(400).send('bad state');

  const { data } = await axios.post(`https://${shop}/admin/oauth/access_token`, {
    client_id: env.SHOPIFY_API_KEY,
    client_secret: env.SHOPIFY_API_SECRET,
    code,
  });

  const doc = await Shop.findOneAndUpdate(
    { shopDomain: shop },
    { shopDomain: shop, accessToken: data.access_token, scope: data.scope, installedAt: new Date() },
    { upsert: true, new: true }
  );

  await registerWebhooks(doc);
  res.redirect(`${env.ADMIN_URL}?shop=${shop}`);
});

export default router;
