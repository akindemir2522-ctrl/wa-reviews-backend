import Shop from '../models/Shop.js';
import Customer from '../models/Customer.js';
import Reward from '../models/Reward.js';
import { createDiscountCode } from './shopify.js';
export function computeReviewPoints(d,{ hasImages,hasVideos }){
  const p=d.points; let t=p.perReview; if(hasImages)t+=p.perImage; if(hasVideos)t+=p.perVideo; return Math.min(t,p.maxPerOrder||t);
}
export function tierFor(d,l){
  const s=[...d.tiers].sort((a,b)=>a.minPoints-b.minPoints); let t=s[0]; for(const x of s)if(l>=x.minPoints)t=x; return t;
}
export function progressToNextTier(d,l){
  const s=[...d.tiers].sort((a,b)=>a.minPoints-b.minPoints);
  const c=tierFor(d,l), n=s.find(t=>t.minPoints>c.minPoints);
  if(!n)return { current:c.name,next:null,progress:1 };
  const span=n.minPoints-c.minPoints, done=l-c.minPoints;
  return { current:c.name,next:n.name,progress:Math.min(1,done/span),pointsToGo:n.minPoints-l };
}
export async function awardForReview({ shop,customerId,reviewId,points,reason }){
  const [shopDoc,customer]=await Promise.all([Shop.findOne({ shop }),Customer.findById(customerId)]);
  if(!shopDoc||!customer)return { ok:false };
  customer.points+=points; customer.lifetimePoints+=points; customer.reviewCount+=1;
  customer.tier=tierFor(shopDoc,customer.lifetimePoints).name;
  const rewards=[await Reward.create({ shop,customer:customer._id,review:reviewId,kind:'points',points,reason })];
  for(const rule of shopDoc.rewardRules){
    if(customer.points<rule.pointsRequired)continue;
    if(await Reward.findOne({ shop,customer:customer._id,kind:'discount','discount.value':rule.value }))continue;
    const disc=await createDiscountCode({ shop,accessToken:shopDoc.accessToken,customerId:customer.shopifyCustomerId,rule });
    if(disc.ok){ customer.points-=rule.pointsRequired; rewards.push(await Reward.create({ shop,customer:customer._id,kind:'discount',discount:{ ...disc,type:rule.discountType,value:rule.value },reason:`auto:${rule.pointsRequired}pts` })); }
  }
  await customer.save(); return { ok:true,customer,rewards };
}
