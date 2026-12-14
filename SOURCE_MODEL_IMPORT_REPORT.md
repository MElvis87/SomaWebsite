# Soma source-model import report

74 selected source models were imported into their subject folders under assets/3dmodels/. Existing GLBs were not replaced. The pages include factual teaching notes, 96 annotation markers and 148 explained quiz questions. The learner interface contains no work-in-progress badge or maintenance commentary.

## Export and compression

- GLB transfer total: 61.11 MB; preview total: 0.38 MB.
- Meshopt is used on all 74 new files. 139 embedded texture images use KTX2, with UASTC for normal/roughness data and ETC1S for color textures where applicable. Maximum texture dimension: 1024 pixels.
- 118 objects have baked procedural base colors. Supported PBR material inputs and directly mapped image textures were retained where possible.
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

### Barometer

Source: Geography/Barometer.blend

- Missing source texture: a neutral material fallback is used for Material.002.

### Butterfly

Source: Biology/Butterfly.blend

- Unrelated scene geometry and rig-control shapes excluded from the teaching export.

### Chicken anatomy

Source: Biology/chicken.blend

- Construction and staging geometry excluded from the teaching export.

### Cow

Source: Biology/Cow.blend

- Unrelated scene geometry and rig-control shapes excluded from the teaching export.

### Eye cutaway

Source: Biology/Eye.blend

- Glass shader converted to glTF transmission material.

### Fish

Source: Biology/Fish.blend

- Missing source texture: a neutral material fallback is used for Material.002.

### Fjord landscape

Source: Geography/Fjord.blend

- Missing source texture: a neutral material fallback is used for Material.

### Plant branching and leaves

Source: Biology/Generic Plant.blend

- Missing source texture: a neutral material fallback is used for Material.001.
- Missing source texture: a neutral material fallback is used for Simple_Leaf2.
- Missing source texture: a neutral material fallback is used for Simple_leaf1.

### Ileum and intestinal surface

Source: Biology/ileum.blend

- Dense meshes reduced conservatively for the web; review fine anatomical detail.

### Electromagnetic induction

Source: Physics/Induction.blend

- Missing source texture: a neutral material fallback is used for Material.003.

### Mosquito larva

Source: Biology/mosquito_larvae-final.blend

- Construction and staging geometry excluded from the teaching export.

### Rain gauge

Source: Geography/Raingauge.blend

- Dense meshes reduced conservatively for the web; review fine anatomical detail.

### Simple electric circuit

Source: Physics/Simple Circuit.blend

- Dense meshes reduced conservatively for the web; review fine anatomical detail.

### Human skeletal

Source: Biology/Skeleton.blend

- Complex bone shader replaced with a neutral bone-colored PBR material; geometry is preserved.
- Dense meshes reduced conservatively for the web; review fine anatomical detail.

### Teeth and jaw

Source: Biology/Teeth.blend

- Dense meshes reduced conservatively for the web; review fine anatomical detail.

### Tooro royal-crown

Source: Culture/Tooro King Crown.blend

- Missing source texture: a neutral material fallback is used for Material.002.

### Tooro coronation-outfit

Source: Culture/Toro King - Corronation outfit.blend

- Missing source texture: a neutral material fallback is used for Material.001.

### Vernier caliper

Source: Physics/Vernier-Caniper.blend

- Missing source texture: a neutral material fallback is used for Material.002.
- Missing source texture: a neutral material fallback is used for Material.003.

The hypogeal-germination source contained invalid negative texture-coordinate indices and textured geometry without UVs. The web export uses valid UV channel indices and planar UVs for the affected surfaces. Out-of-range material factors were clamped to valid glTF ranges in the affected web exports.

## Inventory

| Subject | Model | GLB | MB | KTX2 images | Questions |
| --- | --- | --- | ---: | ---: | ---: |
| Physics | AC motor | [File](assets/3dmodels/Physics/source-ac-motor.glb) | 0.19 | 0 | 2 |
| Culture | Acholi headdress | [File](assets/3dmodels/Culture/source-acholi-headdress.glb) | 0.04 | 0 | 2 |
| Culture | Adungu construction | [File](assets/3dmodels/Culture/source-adungu.glb) | 0.13 | 3 | 2 |
| Geography | Anemometer | [File](assets/3dmodels/Geography/source-anemometer.glb) | 0.11 | 0 | 2 |
| Physics | Atomic structure | [File](assets/3dmodels/Physics/source-atom.glb) | 0.25 | 0 | 2 |
| Geography | Barometer | [File](assets/3dmodels/Geography/source-barometer.glb) | 0.01 | 0 | 2 |
| Biology | Biceps and upper-limb | [File](assets/3dmodels/Biology/source-biceps.glb) | 0.87 | 24 | 2 |
| Biology | Bone-cell | [File](assets/3dmodels/Biology/source-bone-cells.glb) | 0.15 | 1 | 2 |
| Chemistry | Bunsen burner | [File](assets/3dmodels/Chemistry/source-bunsenburner.glb) | 0.44 | 0 | 2 |
| Biology | Butterfly | [File](assets/3dmodels/Biology/source-butterfly.glb) | 1.93 | 2 | 2 |
| Physics | Capacitor | [File](assets/3dmodels/Physics/source-capacitor.glb) | 0.03 | 0 | 2 |
| Biology | Chicken anatomy | [File](assets/3dmodels/Biology/source-chicken.glb) | 3.28 | 6 | 2 |
| Biology | Cockroach | [File](assets/3dmodels/Biology/source-cockroach.glb) | 2.24 | 3 | 2 |
| Biology | Cow | [File](assets/3dmodels/Biology/source-cow.glb) | 2.36 | 3 | 2 |
| Physics | Cathode-ray tube | [File](assets/3dmodels/Physics/source-crt.glb) | 0.11 | 0 | 2 |
| Physics | DC motor | [File](assets/3dmodels/Physics/source-dcmotorbaked.glb) | 0.16 | 0 | 2 |
| Biology | Vision defects: myopia and hypermetropia | [File](assets/3dmodels/Biology/source-defects.glb) | 0.19 | 0 | 2 |
| Biology | Dicotyledon seed | [File](assets/3dmodels/Biology/source-dicot.glb) | 0.08 | 0 | 2 |
| Biology | Ear anatomy | [File](assets/3dmodels/Biology/source-ear.glb) | 0.04 | 0 | 2 |
| Biology | Egg structure | [File](assets/3dmodels/Biology/source-egg.glb) | 0.23 | 1 | 2 |
| Biology | Epigeal germination | [File](assets/3dmodels/Biology/source-epigeal-germination.glb) | 0.53 | 2 | 2 |
| Biology | Eye cutaway | [File](assets/3dmodels/Biology/source-eye.glb) | 3.81 | 7 | 2 |
| Physics | Volume by displacement | [File](assets/3dmodels/Physics/source-finding-volume-of-an-irregular-object.glb) | 0.02 | 0 | 2 |
| Biology | Fish | [File](assets/3dmodels/Biology/source-fish.glb) | 0.02 | 0 | 2 |
| Geography | Fjord landscape | [File](assets/3dmodels/Geography/source-fjord.glb) | 0.25 | 0 | 2 |
| Biology | Flower structure | [File](assets/3dmodels/Biology/source-flower.glb) | 0.63 | 9 | 2 |
| Physics | Geiger–Müller tube | [File](assets/3dmodels/Physics/source-geiger-muller-tube.glb) | 0.17 | 0 | 2 |
| Biology | Plant branching and leaves | [File](assets/3dmodels/Biology/source-generic-plant.glb) | 0.81 | 0 | 2 |
| Physics | Glass prism | [File](assets/3dmodels/Physics/source-glass-prism.glb) | 0.02 | 1 | 2 |
| Biology | Honey bee | [File](assets/3dmodels/Biology/source-honey-bee.glb) | 3.38 | 10 | 2 |
| Biology | Circulatory-system | [File](assets/3dmodels/Biology/source-human-circulatory-system.glb) | 0.40 | 1 | 2 |
| Biology | Hypogeal germination | [File](assets/3dmodels/Biology/source-hypogeal-germination.glb) | 4.38 | 6 | 2 |
| Biology | Ileum and intestinal surface | [File](assets/3dmodels/Biology/source-ileum.glb) | 1.82 | 3 | 2 |
| Physics | Electromagnetic induction | [File](assets/3dmodels/Physics/source-induction.glb) | 0.09 | 0 | 2 |
| Biology | Joint | [File](assets/3dmodels/Biology/source-joint.glb) | 0.35 | 5 | 2 |
| Biology | Kidney anatomy | [File](assets/3dmodels/Biology/source-kidney.glb) | 0.25 | 0 | 2 |
| Geography | Landscape-feature collection | [File](assets/3dmodels/Geography/source-landscapes1.glb) | 4.12 | 16 | 2 |
| Physics | Magnet and field | [File](assets/3dmodels/Physics/source-magnet.glb) | 0.02 | 0 | 2 |
| Biology | Millipede | [File](assets/3dmodels/Biology/source-millipede.glb) | 0.44 | 5 | 2 |
| Biology | Mitosis stages | [File](assets/3dmodels/Biology/source-mitosis.glb) | 0.88 | 0 | 2 |
| Biology | Monocotyledon seed | [File](assets/3dmodels/Biology/source-monocot.glb) | 1.38 | 0 | 2 |
| Biology | Mosquito larva | [File](assets/3dmodels/Biology/source-mosquito-larvae-final.glb) | 1.66 | 0 | 2 |
| Biology | Mosquito adult | [File](assets/3dmodels/Biology/source-mosquito-model.glb) | 1.79 | 3 | 2 |
| Biology | Mosquito pupa | [File](assets/3dmodels/Biology/source-mosquito-pupa.glb) | 0.75 | 2 | 2 |
| Biology | Muscle-type comparison | [File](assets/3dmodels/Biology/source-muscle-types.glb) | 0.51 | 5 | 2 |
| Biology | Mushroom | [File](assets/3dmodels/Biology/source-mushroom.glb) | 0.33 | 0 | 2 |
| Biology | Nerve cell | [File](assets/3dmodels/Biology/source-nerve-cell.glb) | 0.60 | 1 | 2 |
| Physics | Pendulum | [File](assets/3dmodels/Physics/source-pendulum.glb) | 0.03 | 0 | 2 |
| Biology | Premolar tooth | [File](assets/3dmodels/Biology/source-premolar.glb) | 0.19 | 0 | 2 |
| Biology | Prokaryotic cell | [File](assets/3dmodels/Biology/source-prokaryotic-cell.glb) | 0.34 | 0 | 2 |
| Physics | Electromagnetic-wave propagation | [File](assets/3dmodels/Physics/source-propagation-em-waves.glb) | 0.02 | 2 | 2 |
| Physics | Pulley systems | [File](assets/3dmodels/Physics/source-pulleys.glb) | 1.26 | 3 | 2 |
| Geography | Rain-formation | [File](assets/3dmodels/Geography/source-rainformation.glb) | 0.54 | 0 | 2 |
| Geography | Rain gauge | [File](assets/3dmodels/Geography/source-raingauge.glb) | 3.75 | 7 | 2 |
| Physics | Reed switch | [File](assets/3dmodels/Physics/source-reed-switch.glb) | 0.07 | 0 | 2 |
| Biology | Root-hair cell | [File](assets/3dmodels/Biology/source-root-hair-cell.glb) | 0.34 | 0 | 2 |
| Physics | Simple electric circuit | [File](assets/3dmodels/Physics/source-simple-circuit.glb) | 2.34 | 0 | 2 |
| Biology | Human skeletal | [File](assets/3dmodels/Biology/source-skeleton.glb) | 1.09 | 0 | 2 |
| Biology | Skin cross-section | [File](assets/3dmodels/Biology/source-skin.glb) | 3.39 | 4 | 2 |
| Biology | Stem-cell | [File](assets/3dmodels/Biology/source-stem-cell.glb) | 0.07 | 0 | 2 |
| Geography | Stevenson screen | [File](assets/3dmodels/Geography/source-stevenson-screen.glb) | 0.06 | 0 | 2 |
| Biology | Teeth and jaw | [File](assets/3dmodels/Biology/source-teeth.glb) | 2.81 | 0 | 2 |
| Biology | Gum tissue | [File](assets/3dmodels/Biology/source-thegum.glb) | 0.12 | 0 | 2 |
| Physics | Vacuum-flask structure | [File](assets/3dmodels/Physics/source-thermos-flask.glb) | 0.07 | 0 | 2 |
| Culture | Tooro royal-crown | [File](assets/3dmodels/Culture/source-tooro-king-crown.glb) | 0.02 | 0 | 2 |
| Culture | Tooro coronation-outfit | [File](assets/3dmodels/Culture/source-toro-king-corronation-outfit.glb) | 0.55 | 1 | 2 |
| Physics | USB device | [File](assets/3dmodels/Physics/source-usb-wd.glb) | 0.01 | 0 | 2 |
| Physics | Van de Graaff generator | [File](assets/3dmodels/Physics/source-van-de-graaf-generator.glb) | 0.15 | 0 | 2 |
| Physics | Vernier caliper | [File](assets/3dmodels/Physics/source-vernier-caniper.glb) | 0.02 | 0 | 2 |
| Biology | White-blood-cell | [File](assets/3dmodels/Biology/source-wbc.glb) | 0.55 | 0 | 2 |
| Physics | LED circuit | [File](assets/3dmodels/Physics/source-wc-led.glb) | 0.03 | 0 | 2 |
| Geography | Windsock | [File](assets/3dmodels/Geography/source-windsock.glb) | 0.60 | 2 | 2 |
| Biology | Xylem and phloem | [File](assets/3dmodels/Biology/source-xylem-and-phloem.glb) | 0.21 | 0 | 2 |
| Biology | Yeast cell | [File](assets/3dmodels/Biology/source-yeast-cell.glb) | 0.20 | 1 | 2 |

## Updating

The reproducible working pipeline is at F:/Blender_Ai/soma-import/scripts/. It audits sources, exports Blender scenes without saving the originals, bakes supported procedural colors, compresses the GLBs, validates codecs, and creates the source-model catalog. The original source folder is F:/blender_files/Soma-Models/.

The website's content/source-models.json stores topic assignments, teaching notes, annotations and questions. Run npm run build:source-models after editing that catalog; npm run build:curriculum also runs the source-model builder before refreshing assistant and search content. Run npm run build:public to refresh the local deployable dist folder. Rebuilding is local and does not publish a remote deployment.
