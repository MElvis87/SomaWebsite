import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createInspection} from '../assets/js/soma-inspection.mjs';

function color(value) {
  return {value,clone(){return color(this.value);},copy(other){this.value=other.value;},set(next){this.value=next;}};
}
function material(name,opacity=1) {
  return {name,opacity,transparent:opacity<1,wireframe:false,depthWrite:true,side:0,alphaTest:0.1,
    color:color('#ff8844'),emissive:color('#000000'),metalness:0.7,roughness:0.2,map:{texture:'shared'},updates:0,
    set needsUpdate(value){if(value)this.updates++;}};
}
function fixture() {
  const shell=material('Shell'),inside=material('Interior',0.7);
  let renders=0;
  const mesh={isMesh:true,material:[shell,inside],geometry:{shared:true},isSkinnedMesh:true};
  const scene={model:{traverse(callback){callback(mesh);callback({isMesh:true,material:shell});}},queueRender(){renders++;}};
  return {shell,inside,mesh,scene,viewer:{[Symbol('scene')]:scene},renders:()=>renders};
}
test('inspection fades only the selected surface and restores original appearance',()=>{
  const f=fixture(),inspection=createInspection(f.viewer),texture=f.shell.map,geometry=f.mesh.geometry;
  assert.equal(inspection.surfaces.length,2);
  inspection.apply({transparency:50,target:'0'});
  assert.equal(f.shell.opacity,0.5);assert.equal(f.shell.transparent,true);assert.equal(f.shell.depthWrite,false);
  assert.equal(f.inside.opacity,0.7);
  inspection.apply({mode:'xray',transparency:0,target:'1'});
  assert.equal(f.shell.opacity,1);assert.equal(f.shell.color.value,'#ff8844');
  assert.equal(f.inside.opacity,0.21);assert.equal(f.inside.color.value,'#8bdcff');
  inspection.apply({mode:'wireframe'});
  assert.equal(f.shell.wireframe,true);assert.equal(f.inside.wireframe,true);
  inspection.reset();
  for(const original of [f.shell,f.inside]){
    assert.equal(original.wireframe,false);assert.equal(original.depthWrite,true);assert.equal(original.side,0);
    assert.equal(original.alphaTest,0.1);assert.equal(original.color.value,'#ff8844');
    assert.equal(original.emissive.value,'#000000');assert.equal(original.metalness,0.7);assert.equal(original.roughness,0.2);
  }
  assert.equal(f.inside.opacity,0.7);assert.equal(f.inside.transparent,true);
  assert.equal(f.shell.map,texture);assert.equal(f.mesh.geometry,geometry);assert.equal(f.mesh.isSkinnedMesh,true);
});
test('transparency updates redraw without rebuilding shaders on each slider movement',()=>{
  const f=fixture(),inspection=createInspection(f.viewer);
  inspection.apply({transparency:20});
  const updates=f.shell.updates;
  inspection.apply({transparency:40});
  assert.equal(f.shell.updates,updates);
  assert.equal(f.renders(),2);
  inspection.apply({transparency:1000});assert.ok(f.shell.opacity>0);
  inspection.reset();assert.equal(f.shell.opacity,1);
});
test('inspection fails gracefully for unavailable or empty scenes',()=>{
  assert.throws(()=>createInspection({}),/unavailable/);
  assert.throws(()=>createInspection({[Symbol('scene')]:{model:{traverse(){}},queueRender(){}}}),/No inspectable/);
});
test('the pinned model-viewer bundle retains the scene contract used by inspection',async()=>{
  const source=await readFile('assets/js/model-viewer.min.js','utf8');
  assert.ok(source.includes('Symbol("scene")'));
  assert.ok(source.includes('queueRender()'));
});
