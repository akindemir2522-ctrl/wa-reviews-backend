import { Router } from 'express';
import { verifyShopifyHmac } from '../middleware/shopifyHmac.js';
import { onOrderFulfilled,onOrderPaid,onAppUninstalled,onCustomerRedact } from './handlers.js';
const r=Router();
r.post('/orders-fulfilled',verifyShopifyHmac,onOrderFulfilled);
r.post('/orders-paid',verifyShopifyHmac,onOrderPaid);
r.post('/app-uninstalled',verifyShopifyHmac,onAppUninstalled);
r.post('/customers-redact',verifyShopifyHmac,onCustomerRedact);
export default r;
