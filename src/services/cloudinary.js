import { v2 as cloudinary } from 'cloudinary';
import crypto from 'node:crypto';
cloudinary.config({ cloud_name:process.env.CLOUDINARY_CLOUD_NAME, api_key:process.env.CLOUDINARY_API_KEY, api_secret:process.env.CLOUDINARY_API_SECRET, secure:true });
export function signUpload({ folder,resourceType='auto',timestamp=Math.floor(Date.now()/1000) }) {
  const p={ folder,timestamp,upload_preset:process.env.CLOUDINARY_UPLOAD_PRESET };
  return { cloudName:process.env.CLOUDINARY_CLOUD_NAME, apiKey:process.env.CLOUDINARY_API_KEY,timestamp,folder,uploadPreset:process.env.CLOUDINARY_UPLOAD_PRESET,signature:cloudinary.utils.api_sign_request(p,process.env.CLOUDINARY_API_SECRET),resourceType };
}
export async function destroyAsset(id,t='image'){ return cloudinary.uploader.destroy(id,{ resource_type:t }); }
export async function assertAssetExists(id,t='image') {
  try{ const r=await cloudinary.api.resource(id,{ resource_type:t }); return { ok:true,bytes:r.bytes,format:r.format }; }
  catch { return { ok:false }; }
}
export function fingerprint(buf){ return crypto.createHash('sha256').update(buf).digest('hex'); }
export { cloudinary };
