// Decode Meshopt buffers for Blender without changing the shipped models.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import os from 'node:os';
vm.runInThisContext(await readFile('assets/js/meshopt_decoder.js', 'utf8'));
await globalThis.MeshoptDecoder.ready;
const out = path.join(os.tmpdir(), 'soma-model-previews');
await mkdir(out, { recursive: true });
const models = ['Biology/Amoeba', 'Chemistry/LiebigCondenser', 'Culture/LongDrum', 'Culture/KalanguDrum', 'Physics/ElectricBell'];
for (const name of models) {
  const file = await readFile('assets/3dmodels/' + name + '.glb');
  const jsonSize = file.readUInt32LE(12);
  const doc = JSON.parse(file.subarray(20, 20 + jsonSize).toString());
  const bin = file.subarray(28 + jsonSize);
  const parts = [bin]; let length = bin.length;
  for (const view of doc.bufferViews || []) {
    const ext = view.extensions?.EXT_meshopt_compression;
    if (!ext) continue;
    const bytes = new Uint8Array(ext.count * ext.byteStride);
    globalThis.MeshoptDecoder.decodeGltfBuffer(bytes, ext.count, ext.byteStride,
      bin.subarray(ext.byteOffset || 0, (ext.byteOffset || 0) + ext.byteLength), ext.mode, ext.filter || 'NONE');
    const pad = Buffer.alloc((4 - length % 4) % 4); parts.push(pad); length += pad.length;
    view.buffer = 0; view.byteOffset = length; view.byteLength = bytes.length;
    parts.push(Buffer.from(bytes)); length += bytes.length;
    delete view.extensions.EXT_meshopt_compression;
    if (!Object.keys(view.extensions).length) delete view.extensions;
  }
  doc.buffers = [{ byteLength: length }];
  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    if (doc[key]) doc[key] = doc[key].filter(x => !['EXT_meshopt_compression', 'KHR_texture_basisu'].includes(x));
  }
  // Blender does not decode KTX2; use the material's base color in the preview.
  for (const texture of doc.textures || []) if (texture.extensions?.KHR_texture_basisu) delete texture.extensions.KHR_texture_basisu;
  for (const mat of doc.materials || []) {
    const texture = mat.pbrMetallicRoughness?.baseColorTexture;
    if (texture && doc.textures[texture.index]?.source === undefined) delete mat.pbrMetallicRoughness.baseColorTexture;
  }
  let json = Buffer.from(JSON.stringify(doc)); json = Buffer.concat([json, Buffer.alloc((4-json.length%4)%4,32)]);
  let binary = Buffer.concat(parts); binary = Buffer.concat([binary, Buffer.alloc((4-binary.length%4)%4)]);
  const header = Buffer.alloc(20); header.write('glTF'); header.writeUInt32LE(2,4); header.writeUInt32LE(28+json.length+binary.length,8); header.writeUInt32LE(json.length,12); header.writeUInt32LE(0x4e4f534a,16);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(binary.length); bh.writeUInt32LE(0x004e4942,4);
  await writeFile(path.join(out, path.basename(name)+'.glb'), Buffer.concat([header,json,bh,binary]));
}
console.log(out);
