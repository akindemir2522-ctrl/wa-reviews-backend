import { Router } from 'express';
import crypto from 'node:crypto';
import axios from 'axios';
import Shop from '../models/Shop.js';

const r = Router();

// Begin OAuth. Shopify redirects the merchant here with ?shop=xxx.myshopify.com
r.get('/install', (req, res) => {
  const shop = String(req.query.shop || '');
  if (!/^[a-zA-Z0-9-]+\.myshopify\.com$/.test(shop)) return res.status(400).send('bad shop');
  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${process.env.APP_URL}/auth/callback`;
  const url = `https://${shop}/admin/oauth/authorize?client_id=${process.env.SHOPIFY_API_KEY}` +
    `&scope=${encodeURIComponent(process.env.SHOPIFY_SCOPES)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
  res.cookie('oauth_state', state, { httpOnly: true, secure: true, sameSite: 'lax' });
  res.redirect(url);
});

// OAuth callback â verifies HMAC, exchanges code for offline access token, persists shop.
r.get('/callback', async (req, res, next) => {
  try {
    const { shop, code, hmac, state } = req.query;
    if (!shop || !code || !hmac) return res.status(400).send('missing');
    if (req.cookies?.oauth_state && req.cookies.oauth_state !== state) return res.status(400).send('state mismatch');

    const { hmac: _h, signature: _s, ...rest } = req.query;
    const message = Object.keys(rest).sort().map(k => `${k}=${rest[k]}`).join('&');
    const digest = crypto.createHmac('sha256', process.env.SHOPIFY_API_SECRET).update(message).digest('hex');
    if (digest !== hmac) return res.status(401).send('bad hmac');

    const { data } = await axios.post(`https://${shop}/admin/oauth/access_token`, {
      client_id: process.env.SHOPIFY_API_KEY,
      client_secret: process.env.SHOPIFY_API_SECRET,
      code,
    });

    await Shop.findOneAndUpdate(
      { shop },
      { $set: { accessToken: data.access_token, scopes: (data.scope || '').split(','), installedAt: new Date(), uninstalledAt: null } },
      { upsert: true, new: true }
    );

    // TODO: register webhooks here (orders/fulfilled, orders/paid, app/uninstalled, customers/redact)
    res.redirect(`${process.env.APP_URL}/admin?shop=${shop}`);
  } catch (e) { next(e); }
});

export default r;
