import {writeFile,stat} from 'node:fs/promises';
import {modelAssignments as models} from '../content/model-assignments.mjs';
import {lessons} from '../content/curriculum.mjs';
let total=0,previews=0,triangles=0;
const rows=[];
for(const lesson of lessons){
  const m=models[lesson.id];if(!m)continue;
  total+=m.bytes;previews+=(await stat(m.poster)).size;
  rows.push(`| ${lesson.subject} | ${lesson.title} | [GLB](${m.src}) | ${(m.bytes/1024).toFixed(1)} | ${m.notes.length} |`);
}
const count=Object.keys(models).length;
await writeFile('TEACHING_MODELS.md',`# Soma teaching models

${count} original, locally generated GLB teaching models across six subjects. All 40 extended science, computing and geography lessons have models; culture lessons include selected construction studies. Existing models are retained.

Total GLB transfer if every model is opened: ${(total/1024/1024).toFixed(2)} MiB. Total WebP preview images: ${(previews/1024/1024).toFixed(2)} MiB. Models do not download until activated. Each asset is below 2 MB, 70,000 triangles and 12 material meshes; no external textures are required.

These are simplified structural and process diagrams, not photorealistic scans, numerical simulations or authenticated cultural specimens. Each lesson includes the model's specific limitations, numbered hotspots and text equivalents in a disclosure below the viewer. Animations, adjustable controls and audio are not claimed by these static assets. Lesson activities may describe investigations beyond the model itself.

Cultural construction studies are explicitly illustrative. No community approval, specimen provenance, traditional pattern, tuning or ceremonial authority is claimed. Existing contextual sources accompany each lesson. Community and subject-specialist review is still needed before presenting this collection as a university course resource.

## Rebuild

Run Blender in background mode with factory startup and Python script \`scripts/generate-teaching-models.py\`. It writes GLBs into subject folders under \`assets/3dmodels/\`, preview images under \`assets/images/model-previews/\`, and annotations in \`content/generated-models.json\`. Existing catalog entries with both files present are skipped; remove a catalog entry to regenerate a model. The script constructs original geometry without paid generators or downloaded meshes.

Run \`npm run build:curriculum\` to regenerate topic viewers and search content, then \`node scripts/report-teaching-models.mjs\` to refresh this inventory. Assignments are loaded through \`content/model-assignments.mjs\`; lesson IDs come from \`content/curriculum.mjs\`. Run \`node --test tests/teaching-models.test.mjs tests/curriculum.test.mjs\` to check asset structure, budgets, subject placement, previews and text labels. Run \`npm run build:public\` to refresh deployable files in dist.

## Inventory

| Subject | Lesson | File | KiB | Labels |
| --- | --- | --- | ---: | ---: |
${rows.join('\n')}

## Teaching references

Geometry is original. Scientific explanations follow the existing lesson notes and their linked OpenStax sources. Cultural explanations use each lesson's linked UNESCO documentation; the barkcloth material study also refers to [Cambridge University Museums' collection account](https://www.museums.cam.ac.uk/blog/2022/10/27/behind-the-scenes-working-with-the-ugandan-barkcloth-collection-at-museum-of-archaeology-anthropology/). No source photographs, videos, sound recordings or scanned meshes are copied into these assets.

${lessons.filter(l=>models[l.id]&&l.subject==='culture').map(l=>`- ${l.title}: [${l.source[0]}](${l.source[1]})`).join('\n')}
`);
console.log(`${count} models; ${(total/1e6).toFixed(2)} MB of GLBs; ${(previews/1e6).toFixed(2)} MB of previews`);
