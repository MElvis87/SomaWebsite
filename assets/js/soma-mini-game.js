/* Soma Puzzle Pairs: no dependencies, network calls or continuous game loop. */
(function () {
  'use strict';
  var decks = {
    biology: [
      ['Heart','Pumps blood','The heart drives pulmonary and systemic circulation.'],
      ['Neuron','Nerve cell','Neurons communicate through electrical signals and chemical synapses.'],
      ['Kidney','Filters blood','Kidneys filter blood and adjust water and dissolved substances.'],
      ['DNA','Genetic code','DNA stores genetic information in its nucleotide sequence.'],
      ['Chloroplast','Photosynthesis','Chloroplasts contain the machinery for photosynthesis in plant cells.'],
      ['Ribosome','Builds proteins','Ribosomes assemble amino acids into proteins.'],
      ['Xylem','Water transport','Xylem transports water and minerals through a plant.'],
      ['Mitosis','Nuclear division','Mitosis normally produces two genetically identical daughter nuclei.']
    ],
    chemistry: [
      ['H₂O','Water','A water molecule contains two hydrogen atoms and one oxygen atom.'],
      ['NaCl','Sodium chloride','Solid sodium chloride forms an ionic lattice rather than separate NaCl molecules.'],
      ['Proton','Positive charge','The number of protons determines an element’s identity.'],
      ['Electron','Negative charge','Electrons occupy quantum states around an atomic nucleus.'],
      ['Isotopes','Neutron variants','Isotopes of one element have the same proton number but different neutron numbers.'],
      ['Covalent bond','Shared electrons','A covalent bond involves shared electron density between nuclei.'],
      ['Catalyst','Faster pathway','A catalyst offers a lower-activation-energy pathway and is regenerated overall.'],
      ['Oxidation','Electron loss','Oxidation is loss of electrons; reduction is gain of electrons.']
    ],
    physics: [
      ['Newton','Force unit','The newton is the SI unit of force: 1 N = 1 kg m/s².'],
      ['Watt','Power unit','Power is the rate of energy transfer, measured in watts.'],
      ['Joule','Energy unit','Energy and work are measured in joules.'],
      ['Ammeter','Measures current','An ammeter is connected in series to measure current.'],
      ['Voltmeter','Measures voltage','A voltmeter is connected across a component to measure potential difference.'],
      ['Frequency','Cycles per second','Frequency is measured in hertz, or cycles per second.'],
      ['Convection','Moving fluid','Convection transfers energy through the bulk movement of a fluid.'],
      ['Lens','Refracts light','A lens forms images by refracting light at its surfaces.']
    ],
    geography: [
      ['Contour','Equal elevation','A contour line connects points at the same elevation.'],
      ['Latitude','North or south','Latitude measures angular position north or south of the equator.'],
      ['Longitude','East or west','Longitude measures angular position east or west of a prime meridian.'],
      ['Weathering','Breakdown in place','Weathering breaks down or changes rock in place.'],
      ['Erosion','Material removal','Erosion removes and transports material.'],
      ['Earth’s tilt','Seasons','Earth’s axial tilt changes sunlight angle and day length through the year.'],
      ['Drainage basin','River catchment','A drainage basin is an area draining toward a shared outlet.'],
      ['Metamorphic','Changed by heat','Metamorphic rocks change under heat, pressure and fluids without fully melting.']
    ],
    computing: [
      ['CPU','Processor','A CPU executes instructions using control logic, registers and arithmetic operations.'],
      ['RAM','Working memory','Ordinary RAM holds working data and loses its contents when power is removed.'],
      ['Bit','Binary digit','A bit has two possible values, commonly written 0 and 1.'],
      ['Byte','Eight bits','An eight-bit byte has 256 possible bit patterns.'],
      ['DNS','Name lookup','DNS resolves hostnames to records such as IP addresses.'],
      ['HTTPS','Protected transit','HTTPS uses TLS to protect HTTP communications in transit.'],
      ['XOR','Inputs differ','An XOR gate is true when its two inputs differ.'],
      ['Primary key','Unique row ID','A primary key uniquely identifies a row in a database table.']
    ],
    culture: [
      ['Baganda','Barkcloth','Baganda barkcloth makers work prepared mutuba bark into cloth.'],
      ['Gayo','Saman','Saman is a coordinated song-and-movement tradition of Gayo communities in Aceh.'],
      ['Māori','Wharenui','A wharenui is a communal meeting house; its history belongs to its specific community.'],
      ['Cherokee','Syllabary','Cherokee syllabary signs represent syllables rather than English letter sounds.'],
      ['Taquile','Textile art','Taquile in Lake Titicaca is known for community textile traditions.'],
      ['Mongol ger','Round dwelling','A ger has a portable frame and coverings; its making and use involve learned knowledge.'],
      ['Al Sadu','Ground loom','Al Sadu weaving is associated with Bedouin craft knowledge in the Arabian Peninsula.'],
      ['Kente','Woven strips','Kente cloth can be assembled from narrow woven strips; designs need specific context.']
    ]
  };
  function shuffle(values, random) {
    var result=values.slice();
    for(var i=result.length-1;i>0;i--){var j=Math.floor(random()*(i+1));var temp=result[i];result[i]=result[j];result[j]=temp;}
    return result;
  }
  function createGame(subject,random) {
    random=random||Math.random;
    var pool=subject==='mixed'?Object.keys(decks).flatMap(function(key){return decks[key].map(function(pair,i){return {id:key+i,pair:pair};});}):
      (decks[subject]||decks.biology).map(function(pair,i){return {id:subject+i,pair:pair};});
    var pairs=shuffle(pool,random).slice(0,8),cards=[];
    pairs.forEach(function(entry){entry.pair.slice(0,2).forEach(function(label){cards.push({id:entry.id,label:label,fact:entry.pair[2]});});});
    return {cards:shuffle(cards,random),selected:[],matched:[],moves:0,pending:false};
  }
  function flip(state,index) {
    if(!Number.isInteger(index)||index<0||index>=16||state.pending||state.matched.includes(index)||state.selected.includes(index)) return {type:'ignored'};
    state.selected.push(index);
    if(state.selected.length===1) return {type:'first'};
    state.moves++;
    var a=state.selected[0],b=state.selected[1];
    if(state.cards[a].id===state.cards[b].id){
      state.matched.push(a,b);state.selected=[];
      return {type:state.matched.length===16?'win':'match',fact:state.cards[a].fact};
    }
    state.pending=true;return {type:'mismatch'};
  }
  function resolve(state){state.selected=[];state.pending=false;}
  var core={decks:decks,createGame:createGame,flip:flip,resolve:resolve};
  if(typeof module==='object'&&module.exports) module.exports=core;
  if(typeof document==='undefined') return;

  var root,panel,launcher,board,status,score,select,state,timer,buttons=[],remoteUser=null,remoteEpoch=0;
  var subjects={biology:'Biology',chemistry:'Chemistry',physics:'Physics',geography:'Geography',computing:'Computer Studies',culture:'Culture',mixed:'All subjects'};
  var pageSubject={'3dbio.html':'biology','3dchem.html':'chemistry','3dphysics.html':'physics','3dgeo.html':'geography','3dcomp.html':'computing','3dculture.html':'culture'};
  function settle(){if(timer){clearTimeout(timer);timer=null;}if(state&&state.pending){resolve(state);paint();}}
  function open(value,restore){
    if(root.hidden) return;
    panel.hidden=!value;launcher.setAttribute('aria-expanded',String(value));
    if(value){window.dispatchEvent(new CustomEvent('soma:floating-open',{detail:{panel:'game'}}));panel.querySelector('.soma-game-close').focus();}
    else{settle();if(restore!==false)(document.getElementById('somaToolsToggle')||launcher).focus();}
  }
  function paint(){
    buttons.forEach(function(button,i){
      var matched=state.matched.includes(i),shown=matched||state.selected.includes(i);
      button.textContent=shown?state.cards[i].label:'?';
      button.setAttribute('aria-label',shown?state.cards[i].label+(matched?', matched':''):'Hidden tile '+(i+1));
      button.setAttribute('aria-pressed',String(shown));
      button.dataset.state=matched?'matched':shown?'shown':'hidden';
      button.disabled=matched;
    });
    score.textContent=(state.matched.length/2)+' / 8 pairs · '+state.moves+' turns';
  }
  function start(){
    settle();state=createGame(select.value);board.replaceChildren();buttons=[];
    state.cards.forEach(function(_,i){
      var button=document.createElement('button');button.type='button';button.className='soma-game-tile';button.dataset.index=String(i);
      board.appendChild(button);buttons.push(button);
    });
    paint();status.textContent='Match a concept with its meaning. Turn over two tiles at a time.';
  }
  function choose(index){
    var result=flip(state,index);if(result.type==='ignored')return;
    paint();
    if(result.type==='first')status.textContent='Now find its matching meaning or concept.';
    if(result.type==='match'||result.type==='win'){
      status.textContent=(result.type==='win'?'All eight pairs found in '+state.moves+' turns! ':'Pair found! ')+result.fact;
      if(result.type==='win')panel.querySelector('.soma-game-new').focus();
      else if(buttons[index].disabled){var next=buttons.find(function(button){return !button.disabled;});if(next)next.focus();}
    }
    if(result.type==='mismatch'){
      status.textContent='Not a pair—remember their positions and try again.';
      timer=setTimeout(function(){timer=null;resolve(state);paint();},1100);
    }
  }
  function sync(){
    var user=window.SomaAuth?window.SomaAuth.currentUser():remoteUser;
    var visible=window.SomaSiteSettings?.miniGameEnabled!==false&&(!user||!user.settings||user.settings.miniGameEnabled!==false);
    if(!visible&&!panel.hidden){open(false,false);launcher.blur();}
    root.hidden=!visible;
    window.dispatchEvent(new CustomEvent('soma:game-availability',{detail:{visible:visible}}));
    if(document.body.classList.contains('soma-game-ready')!==visible)document.body.classList.toggle('soma-game-ready',visible);
    var color=getComputedStyle(document.body).getPropertyValue('--primary').trim()||'#2563eb';
    if(/^#[a-f\d]{6}$/i.test(color)){
      var rgb=[1,3,5].map(function(i){var v=parseInt(color.slice(i,i+2),16)/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});
      root.style.setProperty('--game-primary',color);
      root.style.setProperty('--game-primary-ink',rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#0f172a':'#fff');
    }
  }
  function refreshRemoteUser(){
    if(location.protocol==='file:')return;
    var version=++remoteEpoch,headers={};
    try{var token=localStorage.getItem('somaAuthToken');if(token)headers.Authorization='Bearer '+token;}catch(_){}
    fetch('/api/auth/me',{headers:headers,credentials:'same-origin'}).then(function(response){return response.ok?response.json():{};})
      .then(function(data){if(version===remoteEpoch){remoteUser=data.user||null;sync();}}).catch(function(){});
  }
  function build(){
    if(document.querySelector('.soma-game'))return;
    root=document.createElement('div');root.className='soma-game';
    root.innerHTML='<button type="button" class="soma-game-launcher" aria-label="Open Puzzle Pairs mini game" aria-expanded="false" aria-controls="somaGamePanel" title="Puzzle Pairs"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7.5 7h9c2 0 3 1.5 3.5 3.5l1 6c.3 2-1.6 3-3 1.7L15 15H9l-3 3.2C4.6 19.5 2.7 18.5 3 16.5l1-6C4.5 8.5 5.5 7 7.5 7Z"/><path d="M7 10v4m-2-2h4"/><circle cx="15" cy="11" r=".8" fill="currentColor"/><circle cx="18" cy="13" r=".8" fill="currentColor"/></svg></button>'+
      '<section class="soma-game-panel" id="somaGamePanel" role="dialog" aria-labelledby="somaGameTitle" hidden><header class="soma-game-header"><div><p>A LITTLE BREAK. A NEW DISCOVERY.</p><h2 id="somaGameTitle">Puzzle Pairs</h2></div><button type="button" class="soma-game-close" aria-label="Close mini game">×</button></header>'+
      '<div class="soma-game-content"><label class="soma-game-deck-label" for="somaGameDeck">Choose a subject</label><div class="soma-game-controls"><select id="somaGameDeck"></select><button type="button" class="soma-game-new">New round</button></div><p class="soma-game-score"></p><div class="soma-game-board" role="group" aria-label="Four by four matching puzzle"></div><p class="soma-game-status" role="status" aria-live="polite"></p><p class="soma-game-note">Match concepts, learn a fact. Use the arrow keys to move between tiles. Signed in? Hide this game in Account settings.</p></div></section>';
    document.body.appendChild(root);panel=root.querySelector('.soma-game-panel');launcher=root.querySelector('.soma-game-launcher');
    board=root.querySelector('.soma-game-board');status=root.querySelector('.soma-game-status');score=root.querySelector('.soma-game-score');select=root.querySelector('select');
    Object.keys(subjects).forEach(function(key){var option=document.createElement('option');option.value=key;option.textContent=subjects[key];select.appendChild(option);});
    select.value=pageSubject[location.pathname.split('/').pop()]||'mixed';
    launcher.addEventListener('click',function(){if(!state)start();open(panel.hidden);});
    root.querySelector('.soma-game-close').addEventListener('click',function(){open(false);});
    root.querySelector('.soma-game-new').addEventListener('click',start);select.addEventListener('change',start);
    board.addEventListener('click',function(event){var tile=event.target.closest('.soma-game-tile');if(tile&&board.contains(tile))choose(Number(tile.dataset.index));});
    root.addEventListener('keydown',function(event){
      if(event.key==='Escape'){event.stopPropagation();open(false);}
      var tile=event.target.closest('.soma-game-tile'),steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4};
      if(tile&&steps[event.key]){event.preventDefault();var index=Number(tile.dataset.index);for(var n=0;n<16;n++){index=(index+steps[event.key]+16)%16;if(!buttons[index].disabled){buttons[index].focus();break;}}}
    });
    window.addEventListener('soma:floating-open',function(event){if(event.detail?.panel!=='game'&&!panel.hidden)open(false,false);});
    window.addEventListener('soma:settings-changed',sync);
    window.addEventListener('soma:site-settings',sync);
    window.addEventListener('storage',function(event){
      if(event.key!=='somaAccountSettings'&&event.key!=='somaAuthToken')return;
      if(window.SomaAuth)window.SomaAuth.sync();else refreshRemoteUser();
    });
    document.addEventListener('visibilitychange',function(){if(document.hidden)settle();});
    if(window.MutationObserver){
      new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class','style','data-theme']});
      new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['style']});
    }
    sync();
    // The standalone checkout has cookie authentication but no navbar auth client.
    if(!window.SomaAuth)refreshRemoteUser();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
}());
