import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDOM} from './helpers/dom.mjs';
import {createDrawing} from '../assets/js/soma-drawing.mjs';

test('temporary pen and eraser strokes support undo, clear recovery, and playback restoration',()=>{
  const dom=makeDOM(),ops=[],notices=[],states=[];
  const context={
    globalCompositeOperation:'source-over',clearRect(){ops.push('clear');},
    beginPath(){},arc(){},fill(){ops.push(this.globalCompositeOperation);},
    moveTo(){},lineTo(){},stroke(){ops.push(this.globalCompositeOperation);}
  };
  const originalDocument=globalThis.document,originalWindow=globalThis.window;
  const originalResize=globalThis.ResizeObserver,originalRAF=globalThis.requestAnimationFrame,originalCAF=globalThis.cancelAnimationFrame;
  globalThis.document=dom.document;globalThis.window={devicePixelRatio:2};
  globalThis.ResizeObserver=class{observe(){}disconnect(){states.push('disconnected');}};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
  const create=dom.document.createElement;
  dom.document.createElement=tag=>{
    const node=create(tag);
    if(tag==='canvas'){
      let captured;
      node.getContext=()=>context;
      node.getBoundingClientRect=()=>({left:0,top:0,width:400,height:300});
      node.setPointerCapture=id=>{captured=id;};node.hasPointerCapture=id=>captured===id;
      node.releasePointerCapture=()=>{captured=null;};
    }
    return node;
  };
  try{
    const host=create('div'),panel=create('div');
    host.getBoundingClientRect=()=>({width:400,height:300});
    const viewer={autoRotate:true,availableAnimations:['Run'],paused:false,pause(){this.paused=true;},play(){this.paused=false;}};
    const drawing=createDrawing({host,viewer,panel,notify:text=>notices.push(text),syncPlayback:value=>states.push(value)});
    const canvas=host.querySelector('canvas'),controls=panel.querySelector('.sv-drawing-controls');
    const [mode,rotate,undo,clear]=controls.children.filter(node=>node.tag==='button');
    const [space,tool,color]=controls.querySelectorAll('select');space.value='screen';
    tool.value='pen';color.value='#ef4444';mode.click();
    assert.equal(viewer.autoRotate,false);assert.equal(viewer.paused,true);
    assert.equal(canvas.width,800);assert.equal(canvas.height,600);
    const down=(x=10)=>dom.emit(canvas,'pointerdown',{button:0,pointerId:3,clientX:x,clientY:20});
    down();dom.emit(canvas,'pointermove',{pointerId:3,clientX:50,clientY:60});dom.emit(canvas,'pointerup',{pointerId:3});
    assert.ok(ops.includes('source-over'));
    tool.value='eraser';down();dom.emit(canvas,'pointerup',{pointerId:3});
    assert.ok(ops.includes('destination-out'));
    undo.click();assert.equal(context.globalCompositeOperation,'source-over');
    clear.click();assert.equal(ops.at(-1),'clear');
    undo.click();assert.equal(ops.at(-1),'source-over');
    rotate.click();assert.equal(viewer.autoRotate,true);assert.equal(viewer.paused,false);
    assert.equal(canvas.style.pointerEvents,'none');
    assert.equal(viewer.model,undefined);
    drawing.dispose();assert.equal(host.querySelector('canvas'),null);
    assert.equal(canvas.width,1);assert.equal(canvas.height,1);
    assert.ok(states.includes('disconnected'));assert.equal(notices.length,0);
  }finally{
    globalThis.document=originalDocument;globalThis.window=originalWindow;
    globalThis.ResizeObserver=originalResize;globalThis.requestAnimationFrame=originalRAF;globalThis.cancelAnimationFrame=originalCAF;
  }
});
