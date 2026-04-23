import { nanoid } from 'nanoid';
import Shop from '../models/Shop.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import Log from '../models/Log.js';
import { reviewRequestQueue } from '../config/queue.js';
import { toE164 } from '../utils/phone.js';
import { logger } from '../config/logger.js';
async function ingestOrder(req,triggerType){
  const { shop }=req.shopify;
  const shopDoc=await Shop.findOne({ shop });
  if(!shopDoc)return { ok:false,reason:'shop_not_installed' };
  if(shopDoc.settings.trigger!==triggerType)return { ok:true,skipped:'trigger_mismatch' };
  const body=req.body;
  const phone=toE164(body.customer?.phone||body.shipping_address?.phone||body.billing_address?.phone);
  if(!phone)return { ok:true,skipped:'no_phone' };
  const customer=await Customer.findOneAndUpdate(
    { shop,phoneE164:phone },
    { $setOnInsert:{ shop,phoneE164:phone,locale:shopDoc.settings.defaultLocale },$set:{ shopifyCustomerId:String(body.customer?.id||''),email:body.customer?.email,firstName:body.customer?.first_name,lastName:body.customer?.last_name } },
    { upsert:true,new:true }
  );
  const token=nanoid(22),delayMs=Math.max(0,(shopDoc.settings.delayDays||0))*24*60*60*1000,scheduledAt=new Date(Date.now()+delayMs);
  const order=await Order.findOneAndUpdate(
    { shop,shopifyOrderId:String(body.id) },
    { $setOnInsert:{ shop,shopifyOrderId:String(body.id),customer:customer._id,phoneE164:phone,email:body.email,orderNumber:body.order_number,currency:body.currency,totalPrice:Number(body.total_price||0),lineItems:(body.line_items||[]).map(li=>({ productId:String(li.product_id||''),variantId:String(li.variant_id||''),title:li.title,quantity:li.quantity,image:li.image?.src })),locale:customer.locale,'reviewRequest.token':token,'reviewRequest.status':'scheduled','reviewRequest.scheduledAt':scheduledAt },$set:{ financialStatus:body.financial_status,fulfillmentStatus:body.fulfillment_status } },
    { upsert:true,new:true }
  );
  await reviewRequestQueue.add('send',{ orderId:String(order._id) },{ jobId:`review-${order._id}`,delay:delayMs,removeOnComplete:501,removeOnFail:1000,attempts:5,backoff:{ type:'exponential',delay:60_000 } });
  return { ok:true };
}
export async function onOrderFulfilled(req,res){ try{ const r=await ingestOrder(req,'fulfilled'); res.json(r); }catch(e){ logger.error({ e },'webhook fulfilled failed'); res.status(200).json({ ok:false }); } }
export async function onOrderPaid(req,res){ try{ const r=await ingestOrder(req,'paid'); res.json(r); }catch(e){ logger.error({ e },'webhook paid failed'); res.status(200).json({ ok:false }); } }
export async function onAppUninstalled(req,res){ const { shop }=req.shopify; await Shop.updateOne({ shop },{ $set:{ uninstalledAt:new Date(),accessToken:'' } }); res.json({ ok:true }); }
export async function onCustomerRedact(req,res){ const { shop }=req.shopify;const email=req.body?.customer?.email,phone=toE164(req.body?.customer?.phone); await Customer.updateOne({ shop,$or:[{ email },{ phoneE164:phone }] },{ $set:{ email:null,phoneE164:null,firstName:null,lastName:null } }); res.json({ ok:true }); }
