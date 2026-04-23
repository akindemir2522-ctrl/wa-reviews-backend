import axios from 'axios';
import { logger } from '../config/logger.js';
const http=axios.create({ baseURL:process.env.D360_BASE_URL,headers:{'D360-API-KEY':process.env.D360_API_KEY,'Content-Type':'application/json'},timeout:15_000 });
export async function sendTemplate({ to,templateName,lang,bodyParams=[] }){
  const payload={ messaging_product:'whatsapp',to:to.replace(/^\+/,''),type:'template',template:{ name:templateName,language:{ code:lang },components:[{ type:'body', parameters:bodyParams.map(v=>({ type:'text',text:String(v) })) }] } };
  try{ const { data }=await http.post('/messages',payload); return { ok:true,id:data?.messages?.[0]?.id,raw:data }; }
  catch(e){ logger.error({ err:e.message },'360dialog send failed'); return { ok:false,error:e.message }; }
}
