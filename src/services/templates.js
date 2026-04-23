export function resolveVariables(tpl,ctx){ return(tpl.variables||[]).map(v=>ctx[v]??''); }
export function renderPreview(tpl,ctx){ return String(tpl.preview||'').replace(/\{\{\s*(\w+)\s*\}\}/g,(_,k)=>ctx[k]??''); }
