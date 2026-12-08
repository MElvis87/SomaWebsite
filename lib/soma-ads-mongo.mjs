import {Buffer} from 'node:buffer';
export function mongoAdStorage(db){const files=db.collection('ad_media');return {
  put:(key,bytes,type)=>files.insertOne({_id:key,bytes:Buffer.from(bytes),type,size:bytes.length}),
  delete:key=>files.deleteOne({_id:key}),
  async head(key){return files.findOne({_id:key},{projection:{size:1,type:1}});},
  async get(key,offset,length){const file=await files.findOne({_id:key});const bytes=file?.bytes?.buffer;return bytes?new Uint8Array(bytes).slice(offset,offset+length):null;}
};}
