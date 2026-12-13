// Small DOM harness for interaction tests; no production dependency is added.
export function makeDOM(html=''){
  let focused;
  class Element{
    constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.events={};this.className='';this.style={};this.hidden=false;this.disabled=false;this.value='';this.checked=false;this.text='';
      this.classList={contains:key=>this.className.split(/\s+/).includes(key),add:key=>{if(!this.classList.contains(key))this.className+=' '+key;},remove:key=>{this.className=this.className.split(/\s+/).filter(value=>value!==key).join(' ');},toggle:(key,value)=>value?this.classList.add(key):this.classList.remove(key)};
      this.style.setProperty=(key,value)=>{this.style[key]=value;};}
    get id(){return this.attrs.id;}set id(value){this.attrs.id=value;}
    setAttribute(key,value){this.attrs[key]=String(value);if(key==='class')this.className=value;if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;
      if(['type','value','href','src','name'].includes(key))this[key]=value;if(key==='hidden')this.hidden=true;if(key==='checked')this.checked=true;}
    getAttribute(key){return this.attrs[key];}removeAttribute(key){delete this.attrs[key];}
    set textContent(value){this.text=String(value);this.children=[];}get textContent(){return this.text+this.children.map(child=>child.textContent).join('');}
    appendChild(child){child.parentElement=this;this.children.push(child);return child;}
    append(...children){children.forEach(child=>this.appendChild(child));}prepend(child){child.parentElement=this;this.children.unshift(child);}
    replaceChildren(...children){this.children=[];this.text='';this.append(...children);}
    remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);this.parentElement=null;}
    matches(selector){
      const compound=selector.match(/^(\.[\w-]+)(\[.*\])$/);if(compound)return this.matches(compound[1])&&this.matches(compound[2]);
      if(selector.startsWith('.'))return this.classList.contains(selector.slice(1));if(selector.startsWith('#'))return this.id===selector.slice(1);
      const attribute=selector.match(/^([\w-]+)?\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/);
      if(attribute){const value=this.attrs[attribute[2]]??this[attribute[2]];return (!attribute[1]||this.tag===attribute[1])&&(attribute[3]===undefined?value!==undefined:String(value)===attribute[3]);}
      return this.tag===selector;
    }
    querySelectorAll(selector){const matches=[];const choices=selector.split(',').map(s=>s.trim().split(/\s+/));
      const visit=node=>{for(const child of node.children){for(const parts of choices){if(!child.matches(parts.at(-1)))continue;let ancestor=child.parentElement,part=parts.length-2;while(part>=0&&ancestor){if(ancestor.matches(parts[part]))part--;ancestor=ancestor.parentElement;}if(part<0){matches.push(child);break;}}visit(child);}};visit(this);return matches;}
    querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
    closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector);}
    contains(node){return node===this||this.children.some(child=>child.contains(node));}
    addEventListener(type,callback){this.events[type]=callback;}focus(){focused=this;}click(){this.events.click?.call(this,{target:this});}
    getBoundingClientRect(){return {height:40};}
  }
  const documentElement=new Element('html'),body=new Element('body');documentElement.appendChild(body);
  const stack=[body];
  for(const match of html.matchAll(/<(\/)?([\w-]+)([^>]*)>/g)){
    if(['html','head','body'].includes(match[2])){if(match[2]==='body'&&!match[1])for(const attr of match[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))body.setAttribute(attr[1],attr[2]||'');continue;}
    if(match[1]){if(stack.length>1)stack.pop();continue;}const node=new Element(match[2]);for(const attr of match[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))node.setAttribute(attr[1],attr[2]||'');
    stack.at(-1).appendChild(node);if(!['input','img','meta','link','br','hr'].includes(match[2]))stack.push(node);
  }
  const events={},document={body,documentElement,head:new Element('head'),readyState:'complete',createElement:tag=>new Element(tag),getElementById:id=>documentElement.querySelector('#'+id),querySelector:s=>documentElement.querySelector(s),querySelectorAll:s=>documentElement.querySelectorAll(s),addEventListener(type,fn){events[type]=fn;}};
  return {document,Element,events,focused:()=>focused,emit(node,type,event={}){node.events[type]?.call(node,{preventDefault(){},target:node,...event});}};
}
