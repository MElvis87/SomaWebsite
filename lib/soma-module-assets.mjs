import {boundedBytes} from './soma-ads.mjs';

const TYPES = {glb:'model/gltf-binary', png:'image/png', jpg:'image/jpeg', webp:'image/webp'};
const KEY = /^[a-f0-9-]{36}\.(?:glb|png|jpg|webp)$/;
function reject(message, status=400) {
  throw Object.assign(new Error(message), {status});
}

function assetType(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = new TextDecoder().decode(bytes.subarray(0,12));
  if (signature.startsWith('glTF')) {
    if (bytes.length < 20 || view.getUint32(4,true)!==2 || view.getUint32(8,true)!==bytes.length || view.getUint32(16,true)!==0x4e4f534a) reject('Choose a valid GLB 2.0 model.');
    const length=view.getUint32(12,true);
    if (length>bytes.length-20) reject('The GLB file is incomplete.');
    let model;
    try { model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length))); }
    catch { reject('The GLB model has invalid metadata.'); }
    if (model?.asset?.version!=='2.0' || !Array.isArray(model.meshes) || !model.meshes.length) reject('Choose a GLB with a 3D mesh.');
    for (const list of [model.buffers,model.images]) {
      if (list===undefined) continue;
      if (!Array.isArray(list)||list.some(entry=>!entry||typeof entry!=='object'||('uri' in entry))) reject('Export the GLB with its textures and buffers embedded.');
    }
    return 'glb';
  }
  if (bytes.length>=24 && view.getUint32(0)===0x89504e47 && view.getUint32(4)===0x0d0a1a0a) return 'png';
  if (bytes.length>=4 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'jpg';
  if (bytes.length>=16 && signature.startsWith('RIFF') && signature.slice(8,12)==='WEBP') return 'webp';
  reject('Choose a GLB model or a PNG, JPEG or WebP thumbnail.');
}

export async function uploadModuleAsset(request,bucket) {
  return storeModuleAsset(await boundedBytes(request),bucket);
}

export async function storeModuleAsset(bytes,bucket) {
  if (!bucket) reject('Model storage is unavailable.',503);
  if(bytes.byteLength>10*1024*1024)reject('Maximum upload size is 10 MiB.',413);
  const extension=assetType(bytes);
  const key=crypto.randomUUID()+'.'+extension;
  await bucket.put('module-assets/'+key,bytes,{httpMetadata:{contentType:TYPES[extension]}});
  return {url:'/api/site/module-assets/'+key};
}

export async function moduleAsset(key,request,bucket) {
  if (!KEY.test(key)||!bucket) return new Response(null,{status:404});
  const path='module-assets/'+key;
  const object=await (request.method==='HEAD'&&bucket.head?bucket.head(path):bucket.get(path));
  if (!object) return new Response(null,{status:404});
  return new Response(request.method==='HEAD'?null:object.body,{headers:{
    'Content-Type':TYPES[key.split('.').at(-1)],
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':'public, max-age=31536000, immutable',
    'Content-Length':String(object.size)
  }});
}

export function mongoModuleAssets(db) {
  const assets=db.collection('module_assets');
  return {
    async put(key,bytes){await assets.insertOne({_id:key,data:Buffer.from(bytes),size:bytes.byteLength});},
    async head(key){return assets.findOne({_id:key},{projection:{size:1}});},
    async get(key){
      const asset=await assets.findOne({_id:key});
      return asset?{size:asset.size,body:new Uint8Array(asset.data.buffer).subarray(0,asset.size)}:null;
    }
  };
}
