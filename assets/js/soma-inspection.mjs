// Adapter for Soma's pinned model-viewer bundle. Keep the scene access covered by tests
// when upgrading model-viewer. No geometry, textures, or renderer is duplicated.
export function createInspection(viewer) {
  const sceneKey = Object.getOwnPropertySymbols(viewer).find(key => key.description === 'scene');
  const scene = sceneKey && viewer[sceneKey];
  if (!scene?.model?.traverse || !scene.queueRender) throw new Error('Inspection tools are unavailable for this model.');
  const materials = new Map();
  scene.model.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material || materials.has(material)) continue;
      materials.set(material, {
        opacity:material.opacity, transparent:material.transparent, wireframe:material.wireframe,
        depthWrite:material.depthWrite, side:material.side, alphaTest:material.alphaTest,
        color:material.color?.clone(), emissive:material.emissive?.clone(),
        metalness:material.metalness, roughness:material.roughness
      });
    }
  });
  if (!materials.size) throw new Error('No inspectable surfaces were found.');
  const entries = [...materials.entries()];
  function restore(material, original) {
    for (const property of ['opacity','transparent','wireframe','depthWrite','side','alphaTest','metalness','roughness']) {
      if (original[property] !== undefined) material[property] = original[property];
    }
    if (original.color) material.color.copy(original.color);
    if (original.emissive) material.emissive.copy(original.emissive);
  }
  function shaderFlags(material) {
    return [material.transparent,material.wireframe,material.side,material.alphaTest].join(':');
  }
  function reset() {
    entries.forEach(([material, original]) => {
      const previous = shaderFlags(material);
      restore(material, original);
      if (previous !== shaderFlags(material)) material.needsUpdate = true;
    });
    scene.queueRender();
  }
  return {
    surfaces:entries.map(([material], index) => ({value:String(index), label:material.name || 'Surface '+(index+1)})),
    reset,
    apply({mode='normal', transparency=0, target='all'} = {}) {
      const fade = 1 - Math.max(0, Math.min(95, Number(transparency) || 0))/100;
      entries.forEach(([material, original], index) => {
        const previous = shaderFlags(material);
        restore(material, original);
        if (target === 'all' || target === String(index)) {
          if (mode === 'wireframe') material.wireframe = true;
          if (mode === 'xray') {
            material.color?.set('#8bdcff');
            material.emissive?.set('#143e52');
            if (original.metalness !== undefined) material.metalness = 0;
            if (original.roughness !== undefined) material.roughness = 0.8;
          }
          const opacity = original.opacity * fade * (mode === 'xray' ? 0.3 : 1);
          if (opacity < original.opacity) {
            material.opacity = opacity;
            material.transparent = true;
            material.depthWrite = false;
            material.alphaTest = 0;
            material.side = 2; // Three.js DoubleSide, from the pinned bundle.
          }
        }
        if (previous !== shaderFlags(material)) material.needsUpdate = true;
      });
      scene.queueRender();
    }
  };
}
