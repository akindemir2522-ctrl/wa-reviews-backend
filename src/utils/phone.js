export function toE164(raw,defaultCountry='+3966'){
  if(!raw)return null; let s=String(raw).replace(/[^\d+]/g,'');
  if(s.startsWith('00'))s='+'+s.slice(2);
  if(!s.startsWith('+')){ if(s.startsWith('0'))s=defaultCountry+s.slice(1); else s=defaultCountry+s; }
  return /^\+\d{8,15}$/.test(s)?s:null;
}
