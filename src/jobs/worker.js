import 'dotenv/config';
import { Worker } from 'bullmq';
import { connection } from '../config/queue.js';
import { connectMongo } from '../config/db.js';
import Shop from '../models/Shop.js';
import Order from '../models/Order.js';
import Log from '../models/Log.js';
import { sendTemplate } from '../services/whatsapp.js';
import { resolveVariables } from '../services/templates.js';
import { logger } from '../config/logger.js';

export function startWorkers() {
  const worker = new Worker('review-request', async job => {
    const { orderId } = job.data;
    const order = await Order.findById(orderId).populate('customer');
    if (!order) return { skipped: 'order_missing' };
    if (order.reviewRequest.status === 'sent') return { skipped: 'already_sent' };

    const shopDoc = await Shop.findOne({ shop: order.shop });
    if (!shopDoc) return { skipped: 'shop_missing' };

    const locale = order.locale || shopDoc.settings.defaultLocale;
    const tpl = shopDoc.templates.find(t => t.locale === locale) || shopDoc.templates[0];
    if (!tpl) return { skipped: 'no_template' };

    const firstItem = order.lineItems[0] || {};
    const reviewUrl = `${process.env.PUBLIC_REVIEW_URL}/r/${order.reviewRequest.token}`;
    const context = {
      customer_name: order.customer?.firstName || '',
      product_name: firstItem.title || '',
      review_url: reviewUrl,
      order_number: order.orderNumber,
    };

    const params = resolveVariables(tpl, context);
    const result = await sendTemplate({
      to: order.phoneE164,
      templateName: tpl.name,
      lang: locale === 'ar' ? 'ar' : 'en_US',
      bodyParams: params,
    });

    if (result.ok) {
      order.reviewRequest.status = 'sent';
      order.reviewRequest.sentAt = new Date();
      order.reviewRequest.messageId = result.id;
      await order.save();
      await Log.create({ shop: order.shop, kind: 'wa_send', refId: String(order._id), message: 'sent', payload: { to: order.phoneE164, id: result.id } });
      return { ok: true };
    }
    order.reviewRequest.status = 'failed';
    order.reviewRequest.error = JSON.stringify(result.error).slice(0, 500);
    await order.save();
    await Log.create({ shop: order.shop, kind: 'wa_send', refId: String(order._id), level: 'error', message: 'failed', payload: result.error });
    throw new Error('wa_send_failed');
  }, { connection, concurrency: 10 });

  worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err: err.message }, 'review-request failed'));
  worker.on('completed', job => logger.info({ jobId: job.id }, 'review-request done'));
  return worker;
}

// standalone entrypoint
if (import.meta.url === `file://${process.argv[1]}`) {
  await connectMongo();
  startWorkers();
  logger.info('worker up');
}
