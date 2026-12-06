# Extended lessons and model previews

The existing subject pages retain their original lessons. The generated expansion adds 64 original lessons: eight each for Biology, Chemistry, Physics, Computer Studies and Geography, and 24 Culture case studies. Biology's alternate page receives the same eight Biology lessons. Each new lesson has three note sections, an application task, a reserved model area, a source link, and two multiple-choice questions with explanations. Practice is local to the browser; scores are not stored or sent to accounts.

This is an expandable selection, not an exhaustive curriculum or a claim to represent every culture. Culture case studies identify particular communities and practices; sources include UNESCO, community institutions and museums. Sources are linked within lessons. The notes are original summaries, not copied source passages. Community review is especially valuable before adding culturally sensitive media.

## Editing and rebuilding

Edit `content/curriculum.mjs`, then run:

```sh
npm run build:curriculum
npm run test:curriculum
```

The build updates only the marked curriculum block within each subject accordion, adds the quiz script and existing model poster attributes, and refreshes the public Soma Guide knowledge index. Keep lesson IDs stable so links continue to work. Edit the source data, rather than hand-editing the generated blocks. Existing content outside the blocks remains in its subject HTML file.

The guide index also includes detailed sections and model captions from every existing subject module, using overlapping passages so content is not lost at excerpt boundaries. Retrieval searches all subjects regardless of the current page, normalizes accents and common word variants, and offers a subject clarification for short cross-subject topic labels. For example, “Mountain” on Computer Studies points to Geography; “yes” confirms that topic. Clarifications use local retrieval and do not spend AI quota. Run `npm run build:assistant` after changes to other public lesson notes.

## Adding a model later

Look up the lesson ID in `content/curriculum.mjs`, then add an entry in `content/model-assignments.mjs`:

```js
export const modelAssignments = {
  'soma-molecular-shape': {
    src: 'assets/3dmodels/Chemistry/Bonds.glb',
    poster: 'assets/images/model-previews/Bonds.webp',
    title: 'Molecular shapes'
  }
};
```

Replace those example paths with real files. Use `type: 'sketchfab'` with a real Sketchfab embed URL for an embedded model. Rebuild after changes. Add annotations within the custom viewer markup if needed, following `soma-viewer.js`'s authoring examples. Keep model attribution and licensing alongside the lesson. The placeholder is explanatory, not a disabled button; the notes and quiz work before any model exists.

For cultural objects, verify the named maker, community, provenance, permissions and any sharing restrictions. A public photograph or scan is not automatically permission to reproduce culturally restricted knowledge. Not every cultural lesson needs a model.

## Existing custom-viewer thumbnails

Five WebP thumbnails in `assets/images/model-previews/` are rendered from the corresponding local GLB geometry. Add a `poster` attribute to any new `<soma-viewer>`. The poster is loaded lazily; clicking **View in 3D** still activates the existing viewer and closing it restores the poster. A broken poster falls back to the normal viewer background. Some compressed textures are unavailable to Blender, so these are geometry previews rather than guaranteed color-identical captures of the interactive scene.

To regenerate the current previews, run `node scripts/prepare-model-previews.mjs` and then Blender with `--background --factory-startup --python scripts/render-model-previews.py` in the same shell environment. The preparation step decompresses temporary copies; shipped GLB files are unchanged. Blender must have its glTF importer available. Render output is 960 × 600 WebP, with all current posters below 100 KB each.

## Verification

`npm run test:curriculum` checks subject coverage, data completeness, answer-position variation, model poster files and local quiz behavior, including incomplete submissions, corrections and reset. `npm run test:assistant` checks retrieval and existing guide behavior. Browser visual verification may still be needed after deployment, particularly on small phones and for newly supplied models.
