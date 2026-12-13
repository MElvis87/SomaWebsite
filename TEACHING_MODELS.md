# Soma teaching models

50 original, locally generated GLB teaching models across six subjects. All 40 extended science, computing and geography lessons have models; culture lessons include selected construction studies. Existing models are retained.

Total GLB transfer if every model is opened: 6.15 MiB. Total WebP preview images: 0.34 MiB. Models do not download until activated. Each asset is below 2 MB, 70,000 triangles and 12 material meshes; no external textures are required.

These are simplified structural and process diagrams, not photorealistic scans, numerical simulations or authenticated cultural specimens. Each lesson includes the model's specific limitations, numbered hotspots and text equivalents in a disclosure below the viewer. Animations, adjustable controls and audio are not claimed by these static assets. Lesson activities may describe investigations beyond the model itself.

Cultural construction studies are explicitly illustrative. No community approval, specimen provenance, traditional pattern, tuning or ceremonial authority is claimed. Existing contextual sources accompany each lesson. Community and subject-specialist review is still needed before presenting this collection as a university course resource.

## Rebuild

Run Blender in background mode with factory startup and Python script `scripts/generate-teaching-models.py`. It writes GLBs into subject folders under `assets/3dmodels/`, preview images under `assets/images/model-previews/`, and annotations in `content/generated-models.json`. Existing catalog entries with both files present are skipped; remove a catalog entry to regenerate a model. The script constructs original geometry without paid generators or downloaded meshes.

Run `npm run build:curriculum` to regenerate topic viewers and search content, then `node scripts/report-teaching-models.mjs` to refresh this inventory. Assignments are loaded through `content/model-assignments.mjs`; lesson IDs come from `content/curriculum.mjs`. Run `node --test tests/teaching-models.test.mjs tests/curriculum.test.mjs` to check asset structure, budgets, subject placement, previews and text labels. Run `npm run build:public` to refresh deployable files in dist.

## Inventory

| Subject | Lesson | File | KiB | Labels |
| --- | --- | --- | ---: | ---: |
| biology | Membranes, diffusion and osmosis | [GLB](assets/3dmodels/Biology/membranes.glb) | 750.1 | 3 |
| biology | Cellular respiration and energy transfer | [GLB](assets/3dmodels/Biology/respiration.glb) | 302.8 | 3 |
| biology | Photosynthesis: light, carbon and leaf structure | [GLB](assets/3dmodels/Biology/photosynthesis.glb) | 39.5 | 3 |
| biology | Meiosis, variation and inheritance | [GLB](assets/3dmodels/Biology/meiosis.glb) | 115.9 | 3 |
| biology | Heart, lungs and double circulation | [GLB](assets/3dmodels/Biology/circulation.glb) | 34.6 | 4 |
| biology | Neurons, synapses and reflex pathways | [GLB](assets/3dmodels/Biology/neurons.glb) | 62.4 | 4 |
| biology | Kidneys, nephrons and water balance | [GLB](assets/3dmodels/Biology/kidneys.glb) | 83.9 | 3 |
| biology | Food webs, nutrient cycles and ecological evidence | [GLB](assets/3dmodels/Biology/food-webs.glb) | 45.5 | 4 |
| chemistry | Atoms, isotopes and electron structure | [GLB](assets/3dmodels/Chemistry/atomic-structure.glb) | 123.2 | 3 |
| chemistry | Ionic bonding and crystal lattices | [GLB](assets/3dmodels/Chemistry/ionic-lattices.glb) | 488.7 | 3 |
| chemistry | Covalent bonds, molecular shape and polarity | [GLB](assets/3dmodels/Chemistry/molecular-shape.glb) | 67.9 | 3 |
| chemistry | Moles, equations and stoichiometry | [GLB](assets/3dmodels/Chemistry/moles.glb) | 73.7 | 3 |
| chemistry | Acids, bases, pH and neutralisation | [GLB](assets/3dmodels/Chemistry/acids-buffers.glb) | 29.7 | 3 |
| chemistry | Rates, catalysts and dynamic equilibrium | [GLB](assets/3dmodels/Chemistry/equilibrium.glb) | 44.1 | 3 |
| chemistry | Carbon structures, isomers and polymers | [GLB](assets/3dmodels/Chemistry/organic-isomers.glb) | 49.7 | 3 |
| chemistry | Redox, cells and electrolysis | [GLB](assets/3dmodels/Chemistry/electrochemistry.glb) | 49.2 | 3 |
| physics | Forces, free-body diagrams and Newton’s laws | [GLB](assets/3dmodels/Physics/forces.glb) | 15.6 | 3 |
| physics | Moments, levers and stability | [GLB](assets/3dmodels/Physics/moments.glb) | 13.4 | 3 |
| physics | Work, energy, power and efficiency | [GLB](assets/3dmodels/Physics/energy.glb) | 25.3 | 3 |
| physics | Circuits, resistance and electrical measurements | [GLB](assets/3dmodels/Physics/circuits.glb) | 49.9 | 3 |
| physics | Magnetic fields, motors and induction | [GLB](assets/3dmodels/Physics/induction.glb) | 60.4 | 3 |
| physics | Waves, sound and superposition | [GLB](assets/3dmodels/Physics/waves.glb) | 648.0 | 3 |
| physics | Light, lenses and image formation | [GLB](assets/3dmodels/Physics/optics.glb) | 27.4 | 3 |
| physics | Thermal energy, heat transfer and gas behavior | [GLB](assets/3dmodels/Physics/thermal.glb) | 332.8 | 3 |
| computing | Binary, hexadecimal and digital representation | [GLB](assets/3dmodels/Computing/binary.glb) | 72.6 | 3 |
| computing | CPU, memory and the fetch–decode–execute cycle | [GLB](assets/3dmodels/Computing/cpu-memory.glb) | 25.2 | 4 |
| computing | Boolean logic, gates and simple circuits | [GLB](assets/3dmodels/Computing/logic-gates.glb) | 44.0 | 3 |
| computing | Algorithms, searching and complexity | [GLB](assets/3dmodels/Computing/algorithms.glb) | 40.6 | 3 |
| computing | Networks, packets, DNS and HTTP | [GLB](assets/3dmodels/Computing/networks.glb) | 20.1 | 3 |
| computing | Relational databases, keys and queries | [GLB](assets/3dmodels/Computing/databases.glb) | 46.2 | 3 |
| computing | Cybersecurity, authentication and safe design | [GLB](assets/3dmodels/Computing/cybersecurity.glb) | 26.0 | 3 |
| computing | 3D graphics, data and responsible AI | [GLB](assets/3dmodels/Computing/graphics-ai.glb) | 1010.4 | 3 |
| geography | Plate boundaries, earthquakes and volcanoes | [GLB](assets/3dmodels/Geography/plate-boundaries.glb) | 16.7 | 3 |
| geography | Rocks, weathering and the rock cycle | [GLB](assets/3dmodels/Geography/rock-cycle.glb) | 39.1 | 3 |
| geography | Drainage basins, rivers and flooding | [GLB](assets/3dmodels/Geography/rivers.glb) | 13.3 | 4 |
| geography | Coasts, waves and sediment transport | [GLB](assets/3dmodels/Geography/coasts.glb) | 24.1 | 3 |
| geography | Latitude, Earth’s tilt and seasons | [GLB](assets/3dmodels/Geography/seasons.glb) | 212.6 | 3 |
| geography | Weather, climate and the greenhouse effect | [GLB](assets/3dmodels/Geography/weather-climate.glb) | 65.5 | 3 |
| geography | Contours, scale, coordinates and GIS | [GLB](assets/3dmodels/Geography/maps-gis.glb) | 95.6 | 3 |
| geography | Population, settlements and sustainable cities | [GLB](assets/3dmodels/Geography/settlements.glb) | 16.5 | 3 |
| culture | Baganda: barkcloth, material knowledge and Buganda | [GLB](assets/3dmodels/Culture/baganda.glb) | 92.1 | 3 |
| culture | Basoga: Bigwala and ensemble knowledge | [GLB](assets/3dmodels/Culture/basoga.glb) | 37.7 | 3 |
| culture | Ma’di: bowl lyres, music and transmission | [GLB](assets/3dmodels/Culture/madi.glb) | 24.8 | 3 |
| culture | Ghana: Akan and Ewe kente weaving | [GLB](assets/3dmodels/Culture/kente.glb) | 120.8 | 3 |
| culture | Morocco: Gnawa music and historical memory | [GLB](assets/3dmodels/Culture/gnawa.glb) | 12.2 | 3 |
| culture | Zimbabwe and Malawi: mbira and sansi | [GLB](assets/3dmodels/Culture/mbira.glb) | 24.6 | 3 |
| culture | Papua: noken and fiber knowledge | [GLB](assets/3dmodels/Culture/papua-noken.glb) | 320.4 | 3 |
| culture | Mongolia: the ger as an engineered home | [GLB](assets/3dmodels/Culture/mongol-ger.glb) | 124.5 | 3 |
| culture | Bedouin communities: Al Sadu weaving | [GLB](assets/3dmodels/Culture/bedouin-sadu.glb) | 120.9 | 3 |
| culture | Taquile: Andean textile art and community life | [GLB](assets/3dmodels/Culture/taquile.glb) | 113.6 | 3 |

## Teaching references

Geometry is original. Scientific explanations follow the existing lesson notes and their linked OpenStax sources. Cultural explanations use each lesson's linked UNESCO documentation; the barkcloth material study also refers to [Cambridge University Museums' collection account](https://www.museums.cam.ac.uk/blog/2022/10/27/behind-the-scenes-working-with-the-ugandan-barkcloth-collection-at-museum-of-archaeology-anthropology/). No source photographs, videos, sound recordings or scanned meshes are copied into these assets.

- Baganda: barkcloth, material knowledge and Buganda: [UNESCO: Barkcloth making in Uganda](https://ich.unesco.org/en/RL/barkcloth-making-in-uganda-00139)
- Basoga: Bigwala and ensemble knowledge: [UNESCO: Bigwala](https://ich.unesco.org/en/USL/bigwala-gourd-trumpet-music-and-dance-of-the-busoga-kingdom-in-uganda-00749)
- Ma’di: bowl lyres, music and transmission: [UNESCO: Ma’di bowl lyre music and dance](https://ich.unesco.org/en/USL/ma-di-bowl-lyre-music-and-dance-01187)
- Ghana: Akan and Ewe kente weaving: [UNESCO: Kente craftsmanship](https://ich.unesco.org/en/Decisions/19.COM/7.b.38)
- Morocco: Gnawa music and historical memory: [UNESCO: Gnawa](https://ich.unesco.org/en/RL/gnawa-01170)
- Zimbabwe and Malawi: mbira and sansi: [UNESCO: Crafting and playing Mbira/Sansi](https://www.unesco.org/archives/multimedia/document-4751)
- Papua: noken and fiber knowledge: [UNESCO: Noken craftsmanship](https://ich.unesco.org/en/Decisions/7.COM/8.3)
- Mongolia: the ger as an engineered home: [UNESCO: Mongol ger craftsmanship](https://ich.unesco.org/en/RL/traditional-craftsmanship-of-the-mongol-ger-and-its-associated-customs-00872)
- Bedouin communities: Al Sadu weaving: [Abu Dhabi Culture: Al-Sadu](https://abudhabiculture.ae/en/cultural-heritage/intangible/unesco-ich-inscribed-elements/al-sadu)
- Taquile: Andean textile art and community life: [UNESCO: Taquile and its textile art](https://ich.unesco.org/en/RL/textile-art-of-taquile-00166)
