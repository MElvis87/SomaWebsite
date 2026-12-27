// Temporary, screen-space strokes. Loaded only when a teacher opens Draw.
export function createDrawing({host, viewer, panel, notify, syncPlayback}) {
  const canvas=document.createElement('canvas');
  canvas.className='sv-drawing-canvas';
  canvas.setAttribute('aria-hidden','true');
  host.appendChild(canvas);
  const context=canvas.getContext('2d');
  if(!context){canvas.remove();throw Error('Drawing is unavailable on this device.');}
  const cursor=document.createElement('div');
  cursor.className='sv-eraser-cursor';cursor.hidden=true;cursor.setAttribute('aria-hidden','true');host.appendChild(cursor);
  let cursorPoint=null;
  const strokes=[];
  let active=null,enabled=false,disposed=false,frame=0,playback=null,pointCount=0;
  const limit=5000;
  const sceneKey=Object.getOwnPropertySymbols(viewer).find(key=>key.description==='scene');
  const scene=sceneKey&&viewer[sceneKey];
  const surfaceSupported=!!(viewer.positionAndNormalFromPoint&&scene?.target?.localToWorld&&scene?.getCamera);
  let surfaceFrame=0,lastSample=0;
  let previousView='',plane=null;
  function makePlane(){
    const camera=scene.getCamera(),center=viewer.getBoundingBoxCenter(),dimensions=viewer.getDimensions();
    const size=Math.max(dimensions.x,dimensions.y,dimensions.z)||1;
    const origin=scene.target.position.clone().set(center.x,center.y,center.z);
    scene.target.localToWorld(origin);
    const normal=origin.clone();camera.getWorldDirection(normal);
    origin.addScaledVector(normal,-Number(depth.value)*size/100);
    plane={origin,normal,size,right:normal.clone().set(1,0,0).transformDirection(camera.matrixWorld),up:normal.clone().set(0,1,0).transformDirection(camera.matrixWorld)};
  }
  function localPoint(world){const p=scene.target.worldToLocal(world.clone());return [p.x,p.y,p.z];}

  const projectionVector=surfaceSupported?scene.target.position.clone():null;
  function project(point){
    if(!point[2])return point;
    const v=projectionVector.set(...point[2]);
    scene.target.localToWorld(v);v.project(scene.getCamera());
    return v.z>1||v.z< -1?null:[(v.x+1)/2,(1-v.y)/2];
  }
  function animateSurface(time){
    if(disposed)return;
    scene?.target?.updateWorldMatrix?.(true,false);
    const camera=scene?.getCamera?.();
    camera?.updateMatrixWorld?.();
    const view=surfaceSupported?[...(scene.target.matrixWorld?.elements||[]),...(camera?.matrixWorldInverse?.elements||[]),...(camera?.projectionMatrix?.elements||[])].join(','):'';
    if((view!==previousView||active)&&strokes.some(stroke=>stroke.surface)){
      try{redraw();}catch{space.value='screen';
        for(const stroke of strokes){stroke.surface=false;for(const point of stroke.points||[])point.length=2;}
        surfaceFrame=0;notify('Surface rendering stopped safely. Marks are now screen overlays.');return;}
      previousView=view;
    }
    surfaceFrame=requestAnimationFrame(animateSurface);
  }

  const controls=document.createElement('div');
  controls.className='sv-drawing-controls';
  const guide=document.createElement('p');
  guide.textContent='Draw over the current view with a mouse, touch or pen. Screen marks stay on screen. Surface marks rotate with the model but do not follow animated bending. Drawings are temporary.';
  function button(text,action){
    const button=document.createElement('button');button.type='button';button.textContent=text;
    button.addEventListener('click',action);controls.appendChild(button);return button;
  }
  const mode=button('Draw',()=>setEnabled(true));
  const rotate=button('Rotate model',()=>setEnabled(false));
  rotate.setAttribute('aria-pressed','true');
  mode.setAttribute('aria-pressed','false');
  function select(label,options){
    const wrapper=document.createElement('label'),input=document.createElement('select');wrapper.textContent=label;
    for(const [value,text] of options){const option=document.createElement('option');option.value=value;option.textContent=text;input.appendChild(option);}
    wrapper.appendChild(input);controls.appendChild(wrapper);return input;
  }
  const space=select('Drawing space',[['screen','Screen overlay'],...(surfaceSupported?[['surface','3D surface - fixed strokes'],['plane','3D plane - draw in empty space']]:[])]);
  space.parentElement.style.gridColumn='1 / -1';
  const depthLabel=document.createElement('label'),depth=document.createElement('input');
  depthLabel.textContent='Plane depth - nearer / farther';
  depth.type='range';depth.min='-100';depth.max='100';depth.value='0';depth.setAttribute('aria-label','Drawing plane depth');
  depthLabel.appendChild(depth);controls.appendChild(depthLabel);depthLabel.hidden=true;depthLabel.style.gridColumn='1 / -1';
  const depthGuide=document.createElement('div');depthGuide.className='sv-plane-depth-guide';depthGuide.hidden=true;
  depthGuide.style.gridColumn='1 / -1';
  const depthCaption=document.createElement('output');depthCaption.setAttribute('aria-live','polite');
  const diagram=document.createElement('div');diagram.className='sv-depth-diagram';diagram.setAttribute('aria-hidden','true');
  const modelZone=document.createElement('span');modelZone.className='sv-depth-model';modelZone.textContent='Model';
  const marker=document.createElement('span');marker.className='sv-depth-marker';
  diagram.append(modelZone,marker);
  const legend=document.createElement('div');legend.className='sv-depth-legend';
  for(const text of ['Near you','Side view','Farther away']){const span=document.createElement('span');span.textContent=text;legend.appendChild(span);}
  const presets=document.createElement('div');presets.className='sv-depth-presets';
  function showDepth(){
    const value=Number(depth.value);
    marker.style.left=(50-value*.45)+'%';
    depthCaption.textContent=value===0?'Plane through model centre':Math.abs(value)+'% of model size '+(value>0?'toward you':'away from you');
  }
  for(const [value,text] of [[50,'Near'],[0,'Centre'],[-50,'Far']]){
    const preset=document.createElement('button');preset.type='button';preset.textContent=text;
    preset.addEventListener('click',()=>{depth.value=String(value);finish();makePlane();showDepth();redraw();});
    presets.appendChild(preset);
  }
  depthGuide.append(depthCaption,diagram,legend,presets);controls.appendChild(depthGuide);showDepth();
  const planeHelp=document.createElement('p');planeHelp.textContent='Choose an angle, select 3D plane, then Draw. The dashed square shows the drawing plane. The side-view indicator shows depth relative to the model centre; it is a schematic guide, not an exact cross-section. Adjust depth to place it nearer or farther. Strokes stay at their original depth when the slider changes.';
  planeHelp.hidden=true;panel.appendChild(planeHelp);
  space.addEventListener('change',()=>{finish();depthGuide.hidden=depthLabel.hidden=planeHelp.hidden=space.value!=='plane';if(space.value==='plane')makePlane();redraw();});
  depth.addEventListener('input',()=>{finish();makePlane();showDepth();redraw();});
  const tool=select('Tool',[['pen','Pen'],['eraser','Eraser']]);
  const color=select('Colour',[['#ef4444','Red'],['#facc15','Yellow'],['#22d3ee','Cyan'],['#4ade80','Green'],['#ffffff','White'],['#111827','Black']]);
  const widthLabel=document.createElement('label'),width=document.createElement('input');
  widthLabel.textContent='Thickness';width.type='range';width.min='2';width.max='64';width.value='4';width.setAttribute('aria-label','Pen or eraser thickness');
  widthLabel.appendChild(width);controls.appendChild(widthLabel);
  function updateCursor(){
    const erasing=enabled&&tool.value==='eraser';
    cursor.hidden=!erasing||!cursorPoint;
    canvas.style.cursor=erasing?'none':'crosshair';
    widthLabel.firstChild && (widthLabel.firstChild.textContent=tool.value==='eraser'?'Eraser radius':'Pen thickness');
    if(cursorPoint){
      cursor.style.left=cursorPoint[0]+'px';cursor.style.top=cursorPoint[1]+'px';
      cursor.style.width=cursor.style.height=(Number(width.value)*2)+'px';
    }
  }
  tool.addEventListener('change',updateCursor);width.addEventListener('input',updateCursor);
  canvas.addEventListener('pointerleave',()=>{cursorPoint=null;updateCursor();});
  const undo=button('Undo',()=>{
    finish();
    strokes.pop();pointCount=strokes.reduce((sum,stroke)=>sum+(stroke.points?.length||0),0);
    redraw();update();
  });
  const clear=button('Clear drawing',()=>{
    finish();
    if(strokes.length<150){strokes.push({clear:true});redraw();update();}
    else {notify('Use Undo to remove strokes before clearing.');}
  });
  const download=button('Save annotated image',saveImage);
  panel.append(controls,guide);
  function update(){undo.disabled=!strokes.length;clear.disabled=!strokes.length;}
  function setEnabled(value){
    finish();
    if(value===enabled){if(value)syncPlayback(true);return;}
    enabled=value;
    if(value&&space.value==='plane')makePlane();
    canvas.style.pointerEvents=value?'auto':'none';
    canvas.style.touchAction=value?'none':'auto';
    canvas.classList.toggle('sv-drawing-active',value);
    rotate.setAttribute('aria-pressed',String(!value));
    mode.setAttribute('aria-pressed',String(value));
    if(value){
      playback={rotate:viewer.autoRotate,playing:viewer.availableAnimations?.length&&!viewer.paused};
      viewer.autoRotate=false;viewer.pause?.();
    }else if(playback){
      viewer.autoRotate=playback.rotate;
      if(playback.playing)viewer.play();
      playback=null;
    }
    updateCursor();syncPlayback(value);redraw();
  }
  function drawStroke(stroke,length=stroke.points?.length){
    if(stroke.clear){context.clearRect(0,0,canvas.width,canvas.height);return;}
    const scale=canvas.width;
    context.globalCompositeOperation=stroke.erase?'destination-out':'source-over';
    context.strokeStyle=context.fillStyle=stroke.color;
    context.lineWidth=stroke.width*scale;
    context.lineCap=context.lineJoin='round';
    const points=stroke.points;
    const end=project(points[length-1]),previous=length>1?project(points[length-2]):null;
    if(!end||(length>1&&!previous))return;
    if(length===1){
      context.beginPath();context.arc(end[0]*canvas.width,end[1]*canvas.height,context.lineWidth/2,0,Math.PI*2);context.fill();
    }else{
      const a=previous,b=end;
      context.beginPath();context.moveTo(a[0]*canvas.width,a[1]*canvas.height);context.lineTo(b[0]*canvas.width,b[1]*canvas.height);context.stroke();
    }
    context.globalCompositeOperation='source-over';
  }
  function redraw(preview=true){
    context.clearRect(0,0,canvas.width,canvas.height);
    for(const stroke of strokes){
      if(stroke.clear){drawStroke(stroke);continue;}
      for(let i=1;i<=stroke.points.length;i++)drawStroke(stroke,i);
    }
    if(preview&&enabled&&space.value==='plane'&&plane){
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{
        const world=plane.origin.clone().addScaledVector(plane.right,x*plane.size*.6).addScaledVector(plane.up,y*plane.size*.6);
        return project([0,0,localPoint(world)]);
      });
      if(corners.every(Boolean)){
        context.save();context.globalCompositeOperation='source-over';context.strokeStyle='#22d3ee';context.fillStyle='rgba(34,211,238,0.08)';context.lineWidth=1.5;context.setLineDash([6,5]);context.beginPath();
        corners.forEach((p,i)=>{context[i?'lineTo':'moveTo'](p[0]*canvas.width,p[1]*canvas.height);});
        context.closePath();context.fill();context.stroke();context.restore();
      }
    }
  }
  function resize(){
    frame=0;if(disposed)return;
    const bounds=host.getBoundingClientRect();
    const ratio=Math.min(window.devicePixelRatio||1,2,2048/Math.max(bounds.width,bounds.height));
    canvas.width=Math.max(1,Math.round(bounds.width*ratio));canvas.height=Math.max(1,Math.round(bounds.height*ratio));
    redraw();
  }
  const observer=new ResizeObserver(()=>{if(!frame)frame=requestAnimationFrame(resize);});
  observer.observe(host);resize();
  function point(event){
    const bounds=canvas.getBoundingClientRect();
    const screen=[(event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height];
    if(space.value==='plane'){
      if(!plane)makePlane();
      const camera=scene.getCamera();
      const near=projectionVector.clone().set(screen[0]*2-1,1-screen[1]*2,-1).unproject(camera);
      const far=near.clone().set(screen[0]*2-1,1-screen[1]*2,1).unproject(camera);
      const direction=far.sub(near).normalize(),denominator=direction.dot(plane.normal);
      if(Math.abs(denominator)<0.0001)return null;
      const distance=plane.origin.clone().sub(near).dot(plane.normal)/denominator;
      if(distance<0||!Number.isFinite(distance))return null;
      screen.push(localPoint(near.addScaledVector(direction,distance)));
    }
    if(space.value==='surface'){
      const hit=viewer.positionAndNormalFromPoint(event.clientX,event.clientY);
      if(!hit)return null;
      screen.push([hit.position.x,hit.position.y,hit.position.z]);
    }
    return screen;
  }
  function finish(){
    if(!active)return;
    const id=active.id;active=null;
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    update();
  }
  canvas.addEventListener('pointerdown',event=>{
    if(!enabled||active||event.button!==0)return;
    if(strokes.length>=150||pointCount>=limit){notify('Drawing limit reached. Save the image, then use Undo to free space.');return;}
    let first;
    try{first=point(event);}catch{space.value='screen';notify('Surface picking is unavailable. Switched to screen drawing.');return;}
    if(!first)return;
    event.preventDefault();canvas.setPointerCapture(event.pointerId);
    const stroke={erase:tool.value==='eraser',color:color.value,width:Number(width.value)*(tool.value==='eraser'?2:1)/canvas.getBoundingClientRect().width,surface:space.value!=='screen',points:[first]};
    strokes.push(stroke);pointCount++;
    if(stroke.surface&&!surfaceFrame){previousView='';surfaceFrame=requestAnimationFrame(animateSurface);}
    active={id:event.pointerId,stroke};drawStroke(stroke);update();
  });
  canvas.addEventListener('pointermove',event=>{
    const rect=host.getBoundingClientRect();
    cursorPoint=[event.clientX-rect.left,event.clientY-rect.top];updateCursor();
    if(active?.id!==event.pointerId||pointCount>=limit)return;
    if(Date.now()-lastSample<20)return;lastSample=Date.now();
    let next;
    try{next=point(event);}catch{finish();notify('Stroke stopped safely. Try screen drawing.');return;}
    if(!next){finish();return;}
    const last=active.stroke.points.at(-1),bounds=canvas.getBoundingClientRect();
    if(Math.hypot((next[0]-last[0])*bounds.width,(next[1]-last[1])*bounds.height)<1.5)return;
    active.stroke.points.push(next);pointCount++;drawStroke(active.stroke);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,finish);
  async function saveImage(){
    finish();download.disabled=true;
    try{
      if(!viewer.toBlob)throw Error('Image export is unavailable for this model.');
      const blob=await viewer.toBlob({mimeType:'image/png',idealAspect:false});
      if(disposed)return;
      const bitmap=await createImageBitmap(blob);
      if(disposed){bitmap.close();return;}
      const output=document.createElement('canvas');
      const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
      output.width=Math.round(bitmap.width*scale);output.height=Math.round(bitmap.height*scale);
      const ctx=output.getContext('2d');
      ctx.drawImage(bitmap,0,0,output.width,output.height);bitmap.close();
      redraw(false);ctx.drawImage(canvas,0,0,output.width,output.height);redraw();
      const image=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
      output.width=output.height=1;
      if(!image||disposed)throw Error('Could not save this image.');
      const url=URL.createObjectURL(image),link=document.createElement('a');
      link.href=url;link.download='soma-annotated-model.png';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(error){if(!disposed)notify(error.message||'Could not save this image.');}
    finally{download.disabled=false;}
  }
  update();
  return {
    pause(){setEnabled(false);},
    get drawing(){return enabled;},
    dispose(){
      setEnabled(false);disposed=true;observer.disconnect();cancelAnimationFrame(frame);
      cursor.remove();cancelAnimationFrame(surfaceFrame);canvas.remove();canvas.width=canvas.height=1;strokes.length=0;controls.remove();guide.remove();planeHelp.remove();
    }
  };
}
