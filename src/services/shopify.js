import axios from 'axios';
import { nanoid } from 'nanoid';
import { logger } from '../config/logger.js';
const client=(shop,accessToken)=>axios.create({ baseURL:`https://${shop}/admin/api/${process.env.SHOPIFY_API_VERSION}`,headers:{'X-Shopify-Access-Token':accessToken,'Content-Type':'application/json'},timeout:15_000 });
export async function createDiscountCode({ shop,accessToken,customerId,rule }){
  const api=client(shop,accessToken),code=`RET${nanoid(8).toUpperCase()}`,starts_at=new Date().toISOString(),ends_at=new Date(Date.now()+90*24*3600_000).toISOString();
  const pr={ price_rule:{ title:`VA-Metric-${code}`,target_type:'line_item',target_selection:'all',allocation_method:'across',value_type:rule.discountType==='fixed_amount'?'fixed_amount':'percentage',value:`-${Math.abs(Number(rule.value))}`,customer_selection:customerId?'prerequisite':'all',prerequisite_customer_ids:customerId?[Number(customerId)]:undefined,once_per_customer:true,usage_limit:rule.usageLimit||1,starts_at,ends_at } };
  try{
    const prr=await api.post('/price_rules.json',pr),prId=prr.data.price_rule.id;const dc=await api.post(`/price_rules/${prId}/discount_codes.json`,{ discount_code:{ code } });
    return { ok:true,code,priceRuleId:String(prId),discountCodeId:String(dc.data.discount_code.id),expiresAt:new Date(ends_at) };
  }catch(e){ return { ok:false,error:e.message }; }
}
export async function getProduct({ shop,accessToken,productId }){
  if(!productId)return null; try{ const { data }=await client(shop,accessToken).get(`/products/${productId}.json`); return data.product; }catch{ return null; }
}
