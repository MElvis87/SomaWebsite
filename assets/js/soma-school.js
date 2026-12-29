(function(){
 'use strict';
 var workspace=document.getElementById('schoolWorkspace'),status=document.getElementById('schoolStatus');
 var generation=0,userId='',data=null,busy=false;
 function node(tag,text){var el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
 async function request(method,input){return SomaAuth.request('/api/account/schools',{method:method,signal:AbortSignal.timeout(15000),...(input?{body:JSON.stringify(input)}:{})});}
 function row(title,subtitle,action){
  var item=node('div');item.className='school-row';
  var copy=node('p',title);if(subtitle)copy.appendChild(node('small',subtitle));item.appendChild(copy);
  if(action){var button=node('button',action.label);button.type='button';button.addEventListener('click',action.run);item.appendChild(button);}
  return item;
 }
 function form(parent,heading,fields,action,school){
  var details=node('details'),summary=node('summary',heading),form=node('form');details.append(summary,form);
  fields.forEach(function(field){
   var label=node('label',field.label),input=node(field.type==='lessons'?'select':'input');
   input.name=field.name;input.required=true;
   if(field.type==='lessons'){
    input.multiple=true;
    data.lessons.forEach(function(lesson){var option=node('option',lesson.subject+' / '+lesson.title);option.value=lesson.key;input.appendChild(option);});
    var help=node('p','Select up to 20 lessons. On a desktop, use Ctrl or Command to choose several.');form.appendChild(help);
   }else{input.type=field.type||'text';if(field.min)input.min=field.min;if(field.max)input.max=field.max;if(field.value)input.value=field.value;if(input.type==='text')input.maxLength=100;}
   label.appendChild(input);form.appendChild(label);
  });
  form.appendChild(node('button',heading));
  form.addEventListener('submit',function(event){
   event.preventDefault();var input={action:action,school:school};
   new FormData(form).forEach(function(value,key){input[key]=value;});
   if(action==='create-class'){
    input.hours=Number(input.hours);input.limit=Number(input.limit);
    input.lessons=Array.from(form.elements.lessons.selectedOptions,function(option){return option.value;});
   }
   mutate(input,form);
  });
  parent.appendChild(details);
 }
 async function mutate(input,form){
  if(busy)return;
  if(['remove-teacher','revoke-invite','revoke-class'].includes(input.action)&&!confirm('Remove or revoke this access? Classroom revocation takes effect immediately for this grant.'))return;
  busy=true;var epoch=generation;status.textContent='Saving…';
  document.querySelectorAll('#schoolWorkspace button').forEach(function(button){button.disabled=true;});
  try{
   var result=await request('POST',input);
   if(epoch!==generation)return;
   if(form)form.reset();
   if(result.code){
    document.getElementById('newSchoolCode').value=result.code;
    document.getElementById('newSchoolCodeExpiry').textContent='Expires '+new Date(result.expires).toLocaleString();
    document.getElementById('schoolCodeCard').hidden=false;
   }
   await refresh();status.textContent='School workspace updated.';
  }catch(error){if(epoch===generation)status.textContent=error.message||'Could not save. Please try again.';}
  finally{busy=false;document.querySelectorAll('#schoolWorkspace button').forEach(function(button){button.disabled=false;});}
 }
 function render(){
  var list=document.getElementById('schoolList');list.replaceChildren();
  document.getElementById('createSchoolCard').hidden=data.schools.some(function(school){return school.isOwner;});
  data.schools.forEach(function(school){
   var card=node('section');card.className='school-card';card.append(node('h2',school.name),
    node('p',school.isOwner?'School administrator':'Teacher workspace'),
    node('p',school.teachers.length+' / 20 teacher seats used · '+school.invitations.length+' invitations reserved'),
    node('a','Your bookmarks and preferences stay with your personal account.'));
   card.lastChild.href='index.html';
   var summary=node('div');summary.className='school-summary';var free=Math.max(0,20-school.teachers.length-school.invitations.length),expiring=school.classes.filter(function(c){return c.expires-Date.now()<86400000;}).length;summary.append(node('p',free+' seats available'),node('p',school.invitations.length+' pending invitations'),node('p',school.classes.length+' active classrooms'),node('p',expiring+' classrooms expire within 24 hours'));card.appendChild(summary);
   school.teachers.forEach(function(teacher){
    card.appendChild(row(teacher.name||teacher.email,teacher.email,school.isOwner&&teacher.id!==school.owner?{
     label:'Remove teacher',run:function(){mutate({action:'remove-teacher',school:school.id,teacher:teacher.id});}
    }:null));
   });
   if(school.isOwner){
    form(card,'Invite teacher',[{name:'email',label:'Teacher email',type:'email'}],'invite',school.id);
    school.invitations.forEach(function(invitation){
     card.appendChild(row(invitation.email,'Invitation expires '+new Date(invitation.expires).toLocaleString(),{
      label:'Revoke invitation',run:function(){mutate({action:'revoke-invite',school:school.id,invitation:invitation.id});}
     }));
    });
   }
   form(card,'Create classroom code',[
    {name:'name',label:'Class name'},
    {name:'hours',label:'Access duration in hours (maximum 30 days)',type:'number',min:1,max:720,value:24},
    {name:'limit',label:'Maximum student accounts',type:'number',min:1,max:200,value:40},
    {name:'lessons',label:'Lessons this class can open',type:'lessons'}
   ],'create-class',school.id);
   school.classes.forEach(function(classroom){
    card.appendChild(row(classroom.name,classroom.used+' / '+classroom.limit+' students · expires '+new Date(classroom.expires).toLocaleString(),{
     label:'Revoke classroom access',run:function(){mutate({action:'revoke-class',school:school.id,classroom:classroom.id});}
    }));
   });
   list.appendChild(card);
  });
  var classes=document.getElementById('studentClassList');classes.replaceChildren();
  document.getElementById('studentClasses').hidden=!data.classroomAccess.length;
  data.classroomAccess.forEach(function(classroom){
   var section=node('section');section.append(node('h3',classroom.school+' / '+classroom.name),node('p','Access expires '+new Date(classroom.expires).toLocaleString()));
   classroom.lessons.forEach(function(key){
    var lesson=data.lessons.find(function(item){return item.key===key;});
    if(!lesson)return;
    var link=node('a',lesson.title),p=node('p');link.href=key;p.appendChild(link);section.appendChild(p);
   });classes.appendChild(section);
  });
 }
 async function refresh(){
  var epoch=++generation,user=window.SomaAuth?.currentUser(),nextUser=user?.id||'';
  if(nextUser!==userId){
   data=null;document.getElementById('schoolList').replaceChildren();document.getElementById('studentClassList').replaceChildren();
   document.getElementById('studentClasses').hidden=true;document.getElementById('newSchoolCode').value='';document.getElementById('schoolCodeCard').hidden=true;
  }
  userId=nextUser;
  workspace.hidden=!user;document.getElementById('schoolSignIn').hidden=!!user;
  if(!user){data=null;document.getElementById('schoolList').replaceChildren();document.getElementById('newSchoolCode').value='';document.getElementById('schoolCodeCard').hidden=true;return;}
  status.textContent='Loading school workspace…';
  try{var result=await request('GET');if(epoch!==generation||window.SomaAuth?.currentUser()?.id!==userId)return;data=result;render();status.textContent='';}
  catch(error){if(epoch===generation)status.textContent=error.message||'Could not load school workspace.';}
 }
 ['createSchool','joinSchool'].forEach(function(id){
  document.getElementById(id).addEventListener('submit',function(event){
   event.preventDefault();var input=Object.fromEntries(new FormData(this));if(id==='createSchool')input.action='create';mutate(input,this);
  });
 });
 document.getElementById('copySchoolCode').addEventListener('click',async function(){
  var input=document.getElementById('newSchoolCode');
  try{await navigator.clipboard.writeText(input.value);status.textContent='Code copied. Share it only with the intended recipients.';}
  catch{input.select();status.textContent='Select and copy the code above.';}
 });
 document.getElementById('refreshSchool').addEventListener('click',function(){if(!busy)refresh();});
 window.addEventListener('soma:settings-changed',function(){if(!busy)refresh();});
 refresh();
}());
