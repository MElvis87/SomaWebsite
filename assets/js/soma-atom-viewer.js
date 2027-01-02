/* Reusable original low-poly models, loaded only through Soma’s existing viewer. */
(function(){'use strict';if(!window.customElements||customElements.get('soma-atom-viewer'))return;
class Atom extends HTMLElement{
 connectedCallback(){if(this.ready)return;if(!window.SomaElements?.length){this.textContent='The atomic diagram could not load. Please reload the page; the lesson notes remain available.';return;}this.ready=true;this.angle=.3;this.tilt=.45;
 const make=(t,text)=>{const n=document.createElement(t);if(text)n.textContent=text;return n;};
 const label=make('label','Element '),select=make('select');(window.SomaElements||[]).forEach(e=>{const o=make('option',e.z+' · '+e.name+' ('+e.symbol+')');o.value=e.z;select.appendChild(o);});select.value=String(Math.max(1,Math.min(20,Number(this.getAttribute('element'))||1)));select.disabled=this.hasAttribute('fixed');label.appendChild(select);this.appendChild(label);
 this.stage=make('div');this.stage.className='atom-stage';this.appendChild(this.stage);
 this.facts=make('p');this.appendChild(this.facts);this.description=make('p');this.appendChild(this.description);
 const tools=make('div');tools.className='atom-tools';this.info=make('p');this.info.setAttribute('role','status');
 [['Nucleus',()=>{this.info.textContent=this.e.name+'-'+this.e.isotope+': '+this.e.z+' protons and '+(this.e.isotope-this.e.z)+' neutrons. Other isotopes have different neutron counts.';}],['Electron shells',()=>{this.info.textContent=this.e.shells.join(', ')+' electrons in successive shells. Neutral atoms have '+this.e.z+' electrons. These rings are schematic, not electron trajectories.';}],['Reset view',()=>{this.draw();}],['Help',()=>{this.info.textContent='Select an element, then View in 3D. Drag to rotate and scroll or pinch to zoom. Numbered markers reveal annotations. Nucleus and Electron shells reveal annotations. This simplified neutral-atom shell model is not to scale and does not show quantum orbitals. No animation, simulation or uploaded model is needed.';}]].forEach(([text,fn])=>{const b=make('button',text);b.type='button';b.addEventListener('click',fn);tools.appendChild(b);});this.append(tools,this.info);
 const caveat=make('p','Simplified ground-state neutral atoms. Rings are teaching diagrams, not literal electron paths; sizes and distances are not to scale. Neutrons refer only to the named isotope.');caveat.className='atom-caveat';this.appendChild(caveat);this.source=make('a','Element data: Royal Society of Chemistry');this.source.target='_blank';this.source.rel='noopener noreferrer';this.appendChild(this.source);
 const update=()=>{this.e=window.SomaElements[Number(select.value)-1];this.facts.textContent=this.e.name+' · atomic number '+this.e.z+' · group '+this.e.group+' · period '+this.e.period+' · shells '+this.e.shells.join(', ');this.description.textContent='Electron configuration: '+this.e.configuration+'. '+this.e.note;this.info.textContent='Select an annotation to explore this atom.';this.source.href=this.e.source;this.draw();};select.addEventListener('change',update);
 update();}
 draw(){if(!this.e)return;const make=(t,text)=>{const n=document.createElement(t);if(text)n.textContent=text;return n;};const viewer=make('soma-viewer');viewer.setAttribute('src','assets/3dmodels/Elements/element-'+this.e.z+'.glb');viewer.setAttribute('poster','assets/3dmodels/Elements/element-'+this.e.z+'.svg');viewer.setAttribute('title',this.e.name+' atomic structure');viewer.setAttribute('alt','Simplified '+this.e.name+' atom with '+this.e.z+' electrons and annotated shells');
 const note=(title,text,x,y,z)=>{const n=make('soma-note',text);n.setAttribute('title',title);n.setAttribute('position',x+'m '+y+'m '+z+'m');n.setAttribute('normal','0 1 0');viewer.appendChild(n);};
 note('Nucleus: '+this.e.name+'-'+this.e.isotope,this.e.z+' protons (red), '+(this.e.isotope-this.e.z)+' neutrons (blue). This neutron count applies only to this named isotope.',0,.45,0);
 this.e.shells.forEach((count,i)=>{const r=1.05+i*.7,a=.7+i*.8;note('Shell '+(i+1),count+' electrons in this shell in the neutral ground-state atom. The ring is a schematic guide, not a physical electron path.',r*Math.cos(a),.12,r*Math.sin(a));});
 this.stage.replaceChildren(viewer);this.viewer=viewer;
 }

}
customElements.define('soma-atom-viewer',Atom);
}());
