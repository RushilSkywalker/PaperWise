'use strict';
const $ = id => document.getElementById(id);
const icons = {
  document:'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM14 2v6h5M8 13h7m-7 4h4',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18',
  left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
  edit:'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',
  goal:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l6-6m0 0 1-4 3 3-4 1',
  chart:'M4 20v-7m6 7V4m6 16V9m5 11H2',
  drop:'M12 2S4 11 4 15a8 7 0 1 0 16 0c0-4-8-13-8-13Z',
  cloud:'M7 19a5 5 0 1 1 0-10 6 6 0 0 1 12 2 4 4 0 0 1-1 8Z',
  history:'M3 4v6h6 M3.4 10a9 9 0 1 1 .9 6 M12 7v5l3 2',
  reset:'M3 4v6h6 M3.4 10a9 9 0 1 1 .9 6',
  menu:'M3 6h18M3 12h18M3 18h18',
  moon:'M20.8 14.2A9 9 0 0 1 9.8 3.1a9 9 0 1 0 11 11.1Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  settings:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2',
  building:'M2 9h20L12 3 2 9ZM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  sheet:'M6 2h8l5 5v13q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM14 2v6h5M8 12h7m-7 4h7',
  duplex:'M8 2h10q2 0 2 2v12M6 6h8q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V8q0-2 2-2M8 12h4m-4 4h4',
  one:'M4 3h16v18H4Z',two:'M2 4h20v16H2ZM12 4v16',four:'M3 3h18v18H3ZM12 3v18M3 12h18',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
  leaf:'M20 3c-4 4-11 0-14.5 6C0 20 19 26 20 9ZM3 21l11-10',
  layers:'m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
  wallet:'M20 8H5a2 2 0 0 1 0-4l12-2v6M3 6v13q0 2 2 2h15q1 0 1-1V9q0-1-1-1M21 12h-4a2.5 2.5 0 0 0 0 5h4',
  sprout:'M12 21v-5C12 8 4 9 2 9q0 8 10 7M12 14q0-10 10-11 0 10-10 11M6 21h12',
  bookmark:'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-4Z',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  bulb:'M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4',
  down:'m6 9 6 6 6-6',next:'M3 12h18m-7-7 7 7-7 7',close:'M5 5l14 14M19 5 5 19',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
};
function icon(name){
  return '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const form=$('settings');
let mode='individual', months=1, state=null, timer;
function notify(message){
  $('toast').textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>$('toast').textContent='',3100);
}
function updateTheme(){
  const dark=document.documentElement.dataset.theme==='dark';
  $('theme').innerHTML=icon(dark?'sun':'moon');
  $('theme').setAttribute('aria-pressed',dark);
  $('theme').title=dark?'Use light mode':'Use dark mode';
}
$('theme').onclick=()=>{
  const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=theme;
  try{localStorage.setItem('pw-theme',theme)}catch{}
  updateTheme();
};
updateTheme();
function menu(open){
  $('nav').classList.toggle('open',open);
  $('menu').setAttribute('aria-expanded',open);
  $('menu').innerHTML=icon(open?'close':'menu');
}
$('menu').onclick=()=>menu(!$('nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu') && $('nav').classList.contains('open')) menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
function section(){
  let current='dashboard';
  for(const id of ['optimizer','calculator','departments','about']){
    if($(id).getBoundingClientRect().top < Math.max(110,innerHeight*.33)) current=id;
  }
  if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-2) current='about';
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+current)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',section,{passive:true});
section();

for(const input of document.querySelectorAll('.stepper input')){
  for(const step of [-1,1]){
    const btn=document.createElement('button');
    btn.type='button';
    btn.setAttribute('aria-label',(step===1?'Increase ':'Decrease ')+input.labels[0].textContent.toLowerCase());
    btn.innerHTML=icon(step===1?'plus':'minus');
    btn.onclick=()=>{
      if(step===1) input.stepUp(); else input.stepDown();
      render();
    };
    input.insertAdjacentElement(step===1?'afterend':'beforebegin',btn);
  }
}
form.addEventListener('input',render);
form.addEventListener('submit',e=>e.preventDefault());
$('target').onchange=render;
$('resetSettings').onclick=()=>{
  mode='individual';months=1;form.reset();$('target').value='2';
  render();notify('Default settings restored');
};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;render()});
document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{months=Number(b.dataset.period);render()});
function getInput(){
  const input={mode,months,sides:+form.elements.sides.value,layout:+form.elements.layout.value,target:+$('target').value};
  let error='';
  for(const field of form.querySelectorAll('input[type=number]')){
    const value=field.valueAsNumber;
    const invalid=!field.checkValidity();
    field.parentElement.setAttribute('aria-invalid',invalid);
    field.setAttribute('aria-invalid',invalid);
    if(field.id!=='price'){
      field.previousElementSibling.disabled=value<=+field.min;
      field.nextElementSibling.disabled=value>=+field.max;
    }
    if(invalid&&!error)error=field.labels[0].textContent+' must be '+(field.id==='price'?'between ₹0 and ₹1,000 with up to two decimal places.':'a whole number from 1 to '+number(+field.max)+'.');
    input[field.id]=field.disabled?1:value;
  }
  if(error) throw new Error(error);
  return input;
}
function render(){
  $('peopleField').hidden=$('people').disabled=mode==='individual';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode));
  document.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',months===+b.dataset.period));
  let input,r;
  try{
    input=getInput(); r=calculate(input);state={input,r};
  }catch(e){
    state=null;
    $('error').textContent=e.message;
  }
  $('save').disabled=$('download').disabled=!state;
  $('error').hidden=!!state;
  $('tips').replaceChildren();
  for(const tip of (state?recommendations(input,r):['Correct the print settings to see recommendations.'])){
    const li=document.createElement('li');li.textContent=tip;$('tips').append(li);
  }
  const values=state?{percent:r.reduction+'%',saved:number(r.saved),money:money(r.savings),mass:weight(r.grams),
    current:sheets(r.current),new:sheets(r.after),currentTip:money(r.cost)+' · '+sideText(input.sides)+' · '+layoutText(input.layout),
    newTip:money(r.newCost)+' · double-sided · '+layoutText(r.goal)}
    :{percent:'–',saved:'–',money:'–',mass:'–',current:'–',new:'–',currentTip:'',newTip:''};
  for(const [id,value] of Object.entries(values)){
    $(id).textContent=value;
    $(id).classList.toggle('long',value.length>9);
  }
  $('ring').style.strokeDasharray=(r?.reduction||0)+' 100';
  $('ring').style.opacity=r?.saved?1:0;
  $('reduced').style.width=(r?r.after/r.current*100:0)+'%';
  document.querySelector('.track div').style.width=r?'100%':'0%';
  $('targetLabel').textContent=optionName(+$('target').value);
  $('scenario').textContent=r?'Compared with double-sided printing at '+layoutText(r.goal)+'.':'Check the highlighted fields.';
}
render();

$('download').onclick=()=>{
  if(!state)return;
  try{exportPDF(state.input,state.r)}catch{notify('Could not create the PDF. Please try another browser.')}
};
function restore(input){
  mode=input.mode;months=input.months;
  for(const key of ['pages','copies','jobs','price','sides','layout'])form.elements[key].value=input[key];
  $('people').value=mode==='institution'?input.people:100;
  $('target').value=input.target;
  render();$('savedDialog').close();$('calculator').scrollIntoView();notify('Calculation restored');
}
