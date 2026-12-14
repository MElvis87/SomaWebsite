import {readFile,writeFile,stat} from 'node:fs/promises';
const models=JSON.parse(await readFile('content/source-models.json','utf8'));
const sum=k=>models.reduce((n,m)=>n+(m[k]||0),0);
let previewBytes=0;for(const m of models)previewBytes+=(await stat(m.poster)).size;
const issues=models.filter(m=>m.qualityNotes?.some(n=>!/Procedural base color baked/.test(n)));
const text=`# Soma source-model import report

74 selected source models were imported into their subject folders under assets/3dmodels/. Existing GLBs were not replaced. The pages include factual teaching notes, ${models.reduce((n,m)=>n+m.notes.length,0)} annotation markers and 148 explained quiz questions. The learner interface contains no work-in-progress badge or maintenance commentary.

## Export and compression

- GLB transfer total: ${(sum('bytes')/1e6).toFixed(2)} MB; preview total: ${(previewBytes/1e6).toFixed(2)} MB.
- Meshopt is used on all 74 new files. ${sum('textures')} embedded texture images use KTX2, with UASTC for normal/roughness data and ETC1S for color textures where applicable. Maximum texture dimension: 1024 pixels.
- ${sum('bakedObjects')} objects have baked procedural base colors. Supported PBR material inputs and directly mapped image textures were retained where possible.
- Exports are static snapshots of the source scene's selected pose, not animation-preserving exports. Original animation, source geometry and materials remain in the untouched Blender files.
- Construction geometry and rig-control shapes were removed from selected presentation exports. Dense meshes were reduced where needed to keep web rendering practical.
- All final GLBs decode with the site's actual Meshopt decoder. Embedded KTX2 images were checked with Khronos KTX Software using KHR_texture_basisu validation. The decoded glTF assets have zero validation errors; the validator reports some unsupported-KTX2 format notices and generated-tangent notices.

## Already present: skipped

Amoeba; Heart; LBC (Liebig condenser); ElectricBell; ElectricBell1 (alternate of the existing bell); Kalangu; Long Drum. No new viewer was created for these uploaded author models.

## Alternate selections

| Selected | Excluded alternate | Reason |
| --- | --- | --- |
| dcmotorbaked.blend | DC-Motor.blend | Author's baked-material variant |
| Simple Circuit.blend | Simple-Circuit.blend | More developed component assembly |
| Thermos_Flask.blend | Thermos-Flask.blend | More developed flask geometry |
| mosquito_larvae-final.blend | mosquito_larvae.blend | Author's final larval variant |
| Glass Prism.blend | Prism.blend | More useful prism and ray arrangement |
| Generic Plant.blend | Leaves.blend | Broader branching and leaf context |

The existing source Teeth.glb has the same geometry counts as Egg.glb; Teeth.blend was exported instead. Library materials, downloaded asset-library .blend files, backups and non-model planning spreadsheets were not treated as separate teaching models.

## Maintenance observations

These notes are for maintaining the assets, and are not inserted into the learner-facing cards.

${issues.map(m=>`### ${m.title}\n\nSource: ${m.sourceSubject}/${m.sourceFile}\n\n${m.qualityNotes.filter(n=>!/Procedural base color baked/.test(n)).map(n=>'- '+n).join('\n')}`).join('\n\n')}

The hypogeal-germination source contained invalid negative texture-coordinate indices and textured geometry without UVs. The web export uses valid UV channel indices and planar UVs for the affected surfaces. Out-of-range material factors were clamped to valid glTF ranges in the affected web exports.

## Inventory

| Subject | Model | GLB | MB | KTX2 images | Questions |
| --- | --- | --- | ---: | ---: | ---: |
${models.map(m=>`| ${m.subject} | ${m.title} | [File](${m.src}) | ${(m.bytes/1e6).toFixed(2)} | ${m.textures} | ${m.questions.length} |`).join('\n')}

## Updating

The reproducible working pipeline is at F:/Blender_Ai/soma-import/scripts/. It audits sources, exports Blender scenes without saving the originals, bakes supported procedural colors, compresses the GLBs, validates codecs, and creates the source-model catalog. The original source folder is F:/blender_files/Soma-Models/.

The website's content/source-models.json stores topic assignments, teaching notes, annotations and questions. Run npm run build:source-models after editing that catalog; npm run build:curriculum also runs the source-model builder before refreshing assistant and search content. Run npm run build:public to refresh the local deployable dist folder. Rebuilding is local and does not publish a remote deployment.
`;
await writeFile('SOURCE_MODEL_IMPORT_REPORT.md',text);console.log('Report:',models.length,'models,',sum('bytes'),'bytes');
