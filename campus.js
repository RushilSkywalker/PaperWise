'use strict';
const all=selector=>Array.from(document.querySelectorAll(selector));
function choose(attribute,value){
  all('[data-'+attribute+']').forEach(b=>b.setAttribute('aria-pressed',b.dataset[attribute]===value));
}
const activeMonth=localDate().slice(0,7);
const examples=sampleJobs(activeMonth),exampleGoals={};
let month=activeMonth, demo=false, series='sheets', box, data, historyTab='jobs', filterGroup='';
const ready=openLedger().then(result=>{
  box=result;data=box.data;
  demo=!data.started&&!data.jobs.length;
  renderCampus();
});
$('storageWarning').textContent='Storage is unavailable. Changes will last only until you refresh this page.';
function monthly(key){return (demo?examples:data.jobs).filter(j=>j.date.startsWith(key))}
function goalValue(){return demo?(exampleGoals[month]||2500):(data.goals[month]||100)}
function trendData(){
  return Array.from({length:6},(_,i)=>{
    const key=offsetMonth(month,i-5);
    return {key,t:totals(monthly(key))};
  });
}
function renderChart(){
  const trend=trendData(),cost=series==='cost',value=n=>cost?money(n):number(n);
  const pairs=trend.map(({t})=>cost?[t.cost,t.savings]:[t.used,t.saved]);
  const max=Math.max(...pairs.flat(),4),unit=10**Math.floor(Math.log10(max/4)),step=Math.ceil(max/4/unit)*unit,ceil=step*4;
  $('plot').replaceChildren();
  $('plotLabel').textContent=demo?'Demo · 6 months':'6 months';
  const grid=document.createElement('div');grid.className='gridLines';
  for(let n=4;n>=0;n--){
    const line=document.createElement('span'),v=n*step;
    line.textContent=(cost?'₹':'')+new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(v);
    grid.append(line);
  }
  $('plot').append(grid);
  trend.forEach(({key},i)=>{
    const [used,saved]=pairs[i];
    const button=document.createElement('button');
    button.className='plotPair';
    const label=monthLabel(key)+' · '+value(used)+' used · '+value(saved)+' saved';
    button.setAttribute('aria-label',label);
    button.innerHTML='<span class="pairUsed"></span><span class="pairSaved"></span><span class="tick"></span><span class="bubble"></span>';
    button.children[0].style.height=100*used/ceil+'%';button.children[1].style.height=100*saved/ceil+'%';
    button.children[2].textContent=monthLabel(key,true);button.children[3].textContent=label;
    button.onclick=()=>{month=key;renderCampus()};
    $('plot').append(button);
  });
  if(!pairs.flat().some(Boolean)){
    const note=document.createElement('div');note.className='emptyPlot';
    note.textContent=cost?'No costs in these six months':'Log a print job to see your trend';
    $('plot').append(note);
  }
}
function renderCampus(){
  const jobs=monthly(month),t=totals(jobs),goal=goalValue(),progress=t.saved/goal*100;
  choose('demo',demo?'yes':'no');choose('series',series);
  $('monthName').textContent=monthLabel(month);
  $('nextMonth').disabled=month>=activeMonth;
  $('prevMonth').disabled=month<='2000-01';
  $('report').disabled=!jobs.length;
  const stats=[
    ['layers','Sheets used',number(t.used),t.count+' print job'+(t.count===1?'':'s')],
    ['leaf','Sheets saved',number(t.saved),t.count?number(t.saved*100/t.baseline)+'% less paper':'No print jobs yet'],
    ['wallet','Money saved',money(t.savings),money(t.cost)+' spent'],
    ['cloud','CO₂e avoided',weight(t.carbon),'Estimated emissions']
  ];
  $('stats').innerHTML=stats.map(([image,title,val,sub])=>'<div class="card stat"><div>'+icon(image)+title+'</div><strong>'+val+'</strong><small>'+sub+'</small></div>').join('');
  $('progress').textContent=progress>=100?'100%':Math.floor(progress)+'%';
  $('goalRing').style.strokeDasharray=Math.min(progress,100)+' 100';
  $('goalRing').style.opacity=t.saved?1:0;
  $('goalSummary').innerHTML='<strong>'+number(t.saved)+' <span>/ '+number(goal)+'</span></strong> sheets saved<small>'+(progress>=100?'Goal reached':number(goal-t.saved)+' to go')+'</small>';
  $('score').textContent=t.count?t.score+' / 100':'—';
  $('impact').innerHTML='<span>'+icon('sprout')+'<b>'+weight(t.grams)+'</b> paper avoided</span><span>'+icon('drop')+'<b>'+number(t.litres)+' L</b> estimated water avoided</span><a href="#method">Sources and method</a>';
  $('deptSubtitle').textContent=monthLabel(month)+' · '+(demo?'Demo data':'My data')+' · '+t.count+' print jobs';
  $('departmentsList').replaceChildren();
  for(const g of breakdown(data.jobs))$('departmentsList').append(new Option(g.dept,g.dept));
  renderChart();renderDepartments();
}
function renderDepartments(){
  const order=$('order').value;
  const groups=breakdown(monthly(month)).sort((a,b)=>b[order]-a[order]);
  $('deptRows').replaceChildren();
  if(!groups.length)$('deptRows').innerHTML='<tr><td colspan="6">No print jobs for this month. Log a job or select another month on the dashboard.</td></tr>';
  for(const group of groups){
    const row=document.createElement('tr');
    row.innerHTML='<td><button></button><div class="track"><div></div></div></td><td>'+group.count+'</td><td>'+number(group.used)+'</td><td>'+number(group.saved)+'</td><td>'+money(group.cost)+'</td><td>'+group.score+'/100</td>';
    row.querySelector('button').textContent=group.dept;
    row.querySelector('button').onclick=()=>showHistory('jobs',group.dept);
    row.querySelector('.track div').style.width=100*group[order]/(groups[0][order]||1)+'%';
    $('deptRows').append(row);
  }
}
$('order').onchange=renderDepartments;
all('[data-demo]').forEach(b=>b.onclick=async()=>{
  await ready;demo=b.dataset.demo==='yes';
  if(!demo){data.started=true;box.save()}
  renderCampus();
});
all('[data-series]').forEach(b=>b.onclick=()=>{series=b.dataset.series;choose('series',series);renderChart()});
$('prevMonth').onclick=()=>{month=offsetMonth(month,-1);renderCampus()};
$('nextMonth').onclick=()=>{month=offsetMonth(month,1);renderCampus()};
$('monthName').onclick=()=>{month=activeMonth;renderCampus()};
$('report').onclick=async()=>{
  const name='PaperWise-'+month+(demo?'-demo':'')+'.pdf';
  try{downloadBytes(await campusReport(month,monthly(month),goalValue(),demo,trendData()),name)}
  catch{notify('Unable to create the report for this month.')}
};
all('a[href="#method"]').forEach(a=>a.onclick=()=>$('method').open=true);
$('impact').onclick=e=>{if(e.target.closest('a'))$('method').open=true};
$('editGoal').onclick=()=>{
  $('goalTitle').textContent=monthLabel(month)+(demo?' · Demo goal':' · Goal');
  $('goalInput').value=goalValue();$('goalDialog').showModal();
};
$('goalForm').onsubmit=e=>{
  e.preventDefault();
  (demo?exampleGoals:data.goals)[month]=+$('goalInput').value;
  if(!demo)box.save();
  $('goalDialog').close();renderCampus();notify(demo?'Demo goal updated for this session':'Monthly goal saved');
};

all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
all('dialog').forEach(el=>el.onclick=e=>{
  if(e.target!==el)return;
  const b=el.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)el.close();
});
let editing=null;
async function openLog(values={},job=null){
  await ready;
  editing=job;
  $('jobForm').reset();
  $('jobTitle').textContent=job?'Edit print job':'Log print job';
  $('dept').value=values.dept||data.jobs[0]?.dept||'Personal';
  $('printed').max=localDate();
  $('printed').value=values.date||(month===activeMonth?localDate():month+'-01');
  for(const [k,id] of Object.entries({pages:'jobPages',copies:'jobCopies',layout:'jobLayout',removed:'jobRemoved',sides:'jobSides'})){
    if(values[k]!=null)$(id).value=values[k];
  }
  $('jobPrice').value=values.paise!=null?values.paise/100:1;
  updateJob();$('printDialog').showModal();
}
$('newPrint').onclick=$('deptPrint').onclick=()=>openLog();
function updateJob(){
  const j={date:$('printed').value,dept:$('dept').value.trim(),pages:+$('jobPages').value,copies:+$('jobCopies').value,
    removed:+$('jobRemoved').value,layout:+$('jobLayout').value,sides:+$('jobSides').value,paise:Math.round($('jobPrice').value*100)};
  $('jobRemoved').max=Math.max(0,j.pages-1);
  $('dept').setCustomValidity(j.dept?'':'Enter a department or group.');
  const c=jobCounts(j);
  $('jobPreview').textContent=$('jobForm').checkValidity()?sheets(c.used)+' used · '+number(c.saved)+' saved · '+money(c.spent/100)+' spent':'Check all fields. Keep at least one original page.';
  return j;
}
$('jobForm').oninput=updateJob;
$('jobForm').onsubmit=e=>{
  e.preventDefault();
  const j=updateJob();
  if(!$('jobForm').reportValidity())return;
  if(editing)Object.assign(editing,j);else data.jobs.unshift(j);
  month=j.date.slice(0,7);demo=false;data.started=true;box.save();
  $('printDialog').close();renderCampus();notify('Print job saved to My data');
};
$('save').onclick=async()=>{
  await ready;if(!state)return;
  data.estimates.unshift({time:Date.now(),input:state.input});
  data.estimates=data.estimates.slice(0,100);box.save();notify('Saved to History · Estimates');
};
function rememberPDF(entry){
  data.pdf.unshift({...entry,time:Date.now()});
  data.pdf=data.pdf.slice(0,100);box.save();
}
function showHistory(tab='jobs',group=''){
  historyTab=tab;filterGroup=group;choose('tab',tab);
  const records=$('records');records.replaceChildren();
  let list=data[tab];
  if(group)list=monthly(month).filter(j=>j.dept.toLowerCase()===group.toLowerCase());
  $('storageNote').textContent=group?group+' · '+monthLabel(month)+(demo?' · Demo':''):
    ({jobs:'Your logged print jobs across all months.',pdf:'Last 100 exports. Only file names and layout details are saved.',estimates:'Your last 100 saved calculator scenarios.'})[tab];
  if(!list.length)records.innerHTML='<p>No entries yet.</p>';
  list.forEach(entry=>{
    const node=document.createElement('div');node.className='record';
    node.innerHTML='<div><strong></strong><p></p><small></small></div>';
    function action(title,fn,style='outline'){
      const btn=document.createElement('button');btn.className=style;btn.textContent=title;
      btn.onclick=fn;node.append(btn);return btn;
    }
    let title,desc,note;
    if(tab==='jobs'){
      const c=jobCounts(entry);
      title=entry.dept+' · '+sheets(c.used);
      desc=entry.pages+' pages × '+entry.copies+' copies · '+entry.removed+' blanks removed · '+layoutText(entry.layout)+' · '+sideText(entry.sides);
      note=entry.date+' · '+number(c.saved)+' saved · '+money(c.spent/100)+' spent';
      if(!(group&&demo))action('Edit',()=>{$('savedDialog').close();openLog(entry,entry)});
    }else{
      note=new Date(entry.time).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
      if(tab==='pdf'){
        title=entry.name;desc=entry.pages+' pages · '+entry.removed+' removed · '+entry.layout+' per side · '+sideText(entry.sides)+' · '+sheets(entry.used);
        action('Log job',()=>{$('savedDialog').close();openLog(entry)});
      }else{
        const i=entry.input,r=calculate(i);
        title=periodName(i.months)+' · '+sheets(r.saved)+' saved';
        desc=i.mode+' · '+i.pages+' pages × '+i.copies+' copies × '+i.jobs+' docs/mo';
        action('Restore',()=>restore(i));
      }
    }
    node.querySelector('strong').textContent=title;node.querySelector('p').textContent=desc;node.querySelector('small').textContent=note;
    if(!(group&&demo)){
      const del=action('Delete',()=>{
        if(del.dataset.confirm!=='yes'){del.dataset.confirm='yes';del.textContent='Confirm';return}
        data[tab]=data[tab].filter(x=>x!==entry);
        box.save();renderCampus();showHistory(tab,group);
      },'quiet');
    }
    records.append(node);
  });
  if(!$('savedDialog').open)$('savedDialog').showModal();
}
$('history').onclick=async()=>{await ready;showHistory()};
$('close').onclick=()=>$('savedDialog').close();
all('[data-tab]').forEach(btn=>btn.onclick=()=>showHistory(btn.dataset.tab));
