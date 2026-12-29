'use strict';
let currentFile=null, optimized=null, display='after', pageIndex=1, version=0, previewID=0;
const message=value=>$('pdfStatus').textContent=value;
const previewDocument=()=>display==='after'?optimized?.doc:currentFile?.doc;
function canExport(ok){$('getPDF').disabled=$('logPDF').disabled=!ok}
function clearFile(){
  version++;previewID++;
  $('cancelScan').hidden=true;
  optimized?.doc.destroy();currentFile?.doc.destroy();
  optimized=currentFile=null;
  $('studio').hidden=true;$('dropZone').hidden=false;
  $('canvasWrap').replaceChildren();$('blankControls').replaceChildren();$('file').value='';
  message('');canExport(false);
}
async function analyze(file){
  if(!file)return;
  clearFile();
  const token=version;
  let doc;
  try{
    if(file.size>50*1024*1024)throw new RangeError('Choose a PDF smaller than 50 MB.');
    $('dropZone').hidden=true;$('cancelScan').hidden=false;message('Opening document…');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))throw new RangeError('Please choose a PDF document.');
    doc=await openDocument(bytes);
    if(token!==version){doc.destroy();return}
    if(doc.numPages>300)throw new RangeError('This PDF has more than 300 pages. Please split it into smaller parts.');
    const blanks=await scanPages(doc,n=>{if(token!==version)throw Error('Cancelled');message('Checking page '+n+' of '+doc.numPages+' for blank content…')});
    if(token!==version){doc.destroy();return}
    currentFile={doc,bytes,name:file.name,blanks};
    $('fileTitle').textContent=file.name+' · '+doc.numPages+' pages';
    $('purpose').value='notes';$('duplex').checked=true;
    const blankControls=$('blankControls');
    if(blanks.length){
      const desc=document.createElement('small');
      desc.textContent='Possible blank pages. Review in Original view and select only those to remove.';
      blankControls.append(desc);
      const remove=document.createElement('label');remove.className='check';
      remove.innerHTML='<input type="checkbox">Remove all flagged pages ('+blanks.length+')';
      const list=document.createElement('div');list.className='flags';
      blanks.forEach(n=>{
        const line=document.createElement('div');
        line.innerHTML='<label class="check"><input type="checkbox" value="'+n+'">Remove page '+n+'</label><button class="quiet">View</button>';
        line.querySelector('button').onclick=()=>{display='original';pageIndex=n;showPreview()};
        list.append(line);
      });
      const toggle=remove.querySelector('input');
      toggle.onchange=()=>{
        for(const b of list.querySelectorAll('input'))b.checked=toggle.checked;
        rebuild();
      };
      list.onchange=()=>{
        const count=list.querySelectorAll(':checked').length;
        toggle.checked=count===blanks.length;toggle.indeterminate=count>0&&!toggle.checked;
        rebuild();
      };
      blankControls.append(remove,list);
    }else blankControls.textContent='No blank pages detected.';
    $('cancelScan').hidden=true;$('studio').hidden=false;applyPreset();
  }catch(e){
    doc?.destroy();
    if(token!==version)return;
    clearFile();
    message(e instanceof RangeError?e.message:'Could not read the PDF. Use a valid, unlocked document in a recent browser.');
  }
}
function applyPreset(){
  const layout=suggestedLayout(currentFile.doc.numPages,$('purpose').value);
  document.querySelector('input[name="up"][value="'+layout+'"]').checked=true;
  if($('purpose').value==='formal')$('duplex').checked=false;
  else $('duplex').checked=true;
  rebuild();
}
async function rebuild(){
  const token=++version;
  ++previewID;
  const original=currentFile;
  const removed=new Set(all('.flags input:checked').map(el=>+el.value));
  const layout=+document.querySelector('input[name="up"]:checked').value;
  const plan=printPlan(original.doc.numPages,removed,layout,$('duplex').checked);
  const {kept,sides,used,duplex,saved}=plan;
  optimized?.doc.destroy();optimized=null;
  canExport(false);pageIndex=1;display='after';
  $('canvasWrap').replaceChildren();$('pageText').textContent='';$('pageMap').textContent='';
  $('prevPage').disabled=$('nextPage').disabled=true;
  const type=$('purpose').value,rec=suggestedLayout(kept.length,type);
  $('suggestion').textContent=!kept.length?'Keep at least one page.':type==='formal'?'Use one page per side unless your submission rules allow a reduced layout.':kept.length===1?'Keep the last page at full size.':'For '+kept.length+' pages, try '+layoutText(rec)+(rec===4?' for large slides. Check the smallest text.':' to keep notes readable.');
  $('pdfResults').textContent=kept.length?sides+' PDF '+(sides===1?'page':'pages')+' · '+sheets(used)+' to print · '+saved+' saved':'No pages selected';
  $('duplexNote').textContent='A4 · Choose 1 page per side in the print dialog. '+(duplex?'Enable double-sided printing and flip on the '+(layout===2?'short':'long')+' edge.':'Choose single-sided printing.')+' Savings compare against one original page per sheet.';
  if(!kept.length){display='original';showPreview();message('Keep at least one page to create a PDF.');return}
  message('Preparing your layout…');
  try{
    const bytes=await composePDF(original.bytes,original.doc,plan,n=>{
      if(token===version)message('Arranging page '+n+' of '+kept.length+'…');
    });
    if(token!==version)return;
    const doc=await openDocument(bytes);
    if(token!==version){doc.destroy();return}
    if(token!==version){doc.destroy();return}
    optimized={doc,bytes,plan};
    canExport(true);message('');showPreview();
  }catch{
    if(token!==version)return;
    display='original';showPreview();
    message('This PDF could not be rearranged. Try a flattened, unlocked copy.');
  }
}
async function showPreview(){
  const doc=previewDocument();
  if(!doc)return;
  const token=++previewID;
  choose('view',display);
  pageIndex=Math.min(Math.max(1,pageIndex),doc.numPages);
  $('prevPage').disabled=pageIndex===1;$('nextPage').disabled=pageIndex===doc.numPages;
  $('pageText').textContent='Page '+pageIndex+' of '+doc.numPages;
  let caption=originalCaption();
  function originalCaption(){return currentFile.blanks.includes(pageIndex)?'Flagged as possibly blank':'Original document'}
  if(display==='after'){
    const p=optimized.plan,numbers=p.kept.slice((pageIndex-1)*p.layout,pageIndex*p.layout);
    caption='Original '+(numbers.length>1?'pages ':'page ')+numbers.join(', ')+' · Sheet '+Math.ceil(pageIndex/(p.duplex?2:1))+(p.duplex?(pageIndex%2?' front':' back'):'');
  }
  $('pageMap').textContent=caption;
  $('canvasWrap').textContent='Rendering preview…';
  try{
    const canvas=await paintPage(doc,pageIndex,1280);
    if(previewID!==token)return;
    canvas.setAttribute('aria-label',caption);
    $('canvasWrap').replaceChildren(canvas);
  }catch{if(token===previewID)$('canvasWrap').textContent='Preview unavailable for this page.'}
}
$('pick').onclick=()=>$('file').click();
$('file').onchange=e=>analyze(e.target.files[0]);
$('sample').onclick=async()=>{
  try{await analyze(new File([await sampleDocument()],'Campus handout.pdf',{type:'application/pdf'}))}
  catch{message('Could not generate the sample PDF.')}
};
$('dropZone').ondragover=e=>{e.preventDefault();$('dropZone').classList.add('drag')};
$('dropZone').ondragleave=()=>$('dropZone').classList.remove('drag');
$('dropZone').ondrop=e=>{e.preventDefault();$('dropZone').classList.remove('drag');analyze(e.dataTransfer.files[0])};
$('cancelScan').onclick=$('change').onclick=clearFile;
$('purpose').onchange=applyPreset;
all('[name="up"],#duplex').forEach(el=>el.onchange=rebuild);
all('[data-view]').forEach(btn=>btn.onclick=()=>{
  if(btn.dataset.view==='after'&&!optimized)return;
  display=btn.dataset.view;pageIndex=1;showPreview();
});
$('prevPage').onclick=()=>{--pageIndex;showPreview()};
$('nextPage').onclick=()=>{++pageIndex;showPreview()};
function pdfEntry(){
  const p=optimized.plan;
  return {name:currentFile.name,pages:currentFile.doc.numPages,removed:currentFile.doc.numPages-p.kept.length,layout:p.layout,sides:p.duplex?2:1,used:p.used};
}
$('getPDF').onclick=async()=>{
  if(!optimized)return;
  const entry=pdfEntry();
  downloadBytes(optimized.bytes,entry.name.replace(/\.pdf$/i,'')+'-PaperWise.pdf');
  await ready;rememberPDF(entry);notify('PDF exported. Log the job after printing.');
};
$('logPDF').onclick=()=>{if(optimized)openLog(pdfEntry())};
