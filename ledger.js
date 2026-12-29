// Jobs are actual print runs. Forecasts and document exports never enter totals.
function localDate(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function offsetMonth(key,n){
  const [year,month]=key.split('-').map(Number);
  return localDate(new Date(year,month-1+n,1)).slice(0,7);
}
function monthLabel(key,short=false){
  return new Date(key+'-01T12:00:00').toLocaleDateString('en-GB',short?{month:'short'}:{month:'long',year:'numeric'});
}
function jobCounts(j){
  const baseline=j.pages*j.copies;
  const used=Math.ceil((j.pages-j.removed)/(j.layout*j.sides))*j.copies;
  const saved=baseline-used;
  return {baseline,used,saved,spent:used*j.paise,avoided:saved*j.paise};
}
function totals(jobs){
  const t={baseline:0,used:0,saved:0,spent:0,avoided:0};
  for(const job of jobs){
    const counts=jobCounts(job);
    for(const k in t)t[k]+=counts[k];
  }
  return {...t,count:jobs.length,score:t.baseline?Math.round(100*t.saved/t.baseline):null,
    cost:t.spent/100,savings:t.avoided/100,grams:t.saved*4.9896,carbon:t.saved*4.9896*.951,litres:t.saved*.454};
}
function breakdown(jobs){
  const map=new Map();
  for(const j of jobs){
    const id=j.dept.toLowerCase();
    if(!map.has(id))map.set(id,[]);
    map.get(id).push(j);
  }
  return Array.from(map.values(),list=>({dept:list[0].dept,...totals(list)}));
}
function sampleJobs(month){
  const result=[];
  const groups=['Computer Science','Electronics','Mechanical','Civil Engineering'];
  const volumes=[[28,22,18,14],[24,30,20,16],[35,30,16,21],[32,40,24,20],[44,36,28,22],[48,32,24,16]];
  volumes.forEach((sizes,i)=>sizes.forEach((copies,k)=>{
    const date=offsetMonth(month,i-5)+'-01';
    const layout=[[1,1,2,1],[2,1,1,1],[1,2,2,1],[2,2,1,2],[2,2,2,1],[2,4,2,1]][i][k];
    result.push({dept:groups[k],date,pages:20+4*k,copies,layout,sides:(i+k)%3===1?1:2,removed:0,paise:100});
  }));
  return result;
}

// Keep the latest local snapshot in IndexedDB. Local storage also supports
// file viewers where IndexedDB is unavailable.
async function openLedger(){
  const key='pw-campus-v2';
  let db,storage,backup,disk;
  try{storage=window.localStorage;backup=JSON.parse(storage.getItem(key))}catch{}
  try{
    db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open(key,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('campus');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=req.onblocked=reject;
    });
    disk=await new Promise((resolve,reject)=>{
      const req=db.transaction('campus').objectStore('campus').get('ledger');
      req.onsuccess=()=>resolve(req.result);req.onerror=reject;
    });
  }catch{db=null}
  const newer=backup&&(!disk||backup.updated>=disk.updated)?backup:disk;
  let estimates=[];
  try{estimates=JSON.parse(storage.getItem('paperwise-history-v1'))||[]}catch{}
  const data=newer||{jobs:[],pdf:[],estimates,goals:{},updated:0};
  function save(){
    data.updated=Date.now();
    let hasLocal=false;
    try{storage.setItem(key,JSON.stringify(data));hasLocal=true}catch{}
    const warn=()=>{if(!hasLocal)$('storageWarning').hidden=false};
    if(db){
      try{
        const tx=db.transaction('campus','readwrite');
        tx.onabort=tx.onerror=warn;
        tx.objectStore('campus').put(data,'ledger');
      }catch{warn()}
    }else warn();
  }
  return {data,save};
}
