// Offline PDF.js resources are bundled so opening index.html needs no server.
const pdfBytes=name=>Uint8Array.from(atob(PDFAssets[name]),c=>c.charCodeAt(0));
class LocalResources {
  async fetch({filename}){return pdfBytes(filename)}
}
let pdfModule;
async function loadReader(){
  if(!pdfModule){
    const moduleURL=name=>URL.createObjectURL(new Blob([pdfBytes(name)],{type:'text/javascript'}));
    pdfModule=import(moduleURL('pdf')).then(lib=>{
      lib.GlobalWorkerOptions.workerSrc=moduleURL('pdf.worker');
      return lib;
    });
  }
  return pdfModule;
}
async function openDocument(bytes){
  const lib=await loadReader();
  const task=lib.getDocument({data:bytes.slice(),useWorkerFetch:false,BinaryDataFactory:LocalResources,
    isEvalSupported:false,useSystemFonts:false,enableXfa:false,stopAtErrors:true});
  try{return await task.promise}catch(error){await task.destroy();throw error}
}
async function paintPage(doc,n,maxEdge){
  const page=await doc.getPage(n);
  const base=page.getViewport({scale:1});
  const viewport=page.getViewport({scale:maxEdge/Math.max(base.width,base.height)});
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport,background:'white'}).promise;
  return canvas;
}
async function scanPages(doc,progress){
  const blanks=[];
  for(let n=1;n<=doc.numPages;n++){
    const page=await doc.getPage(n);
    const text=await page.getTextContent();
    if(!text.items.some(item=>item.str?.trim())){
      const canvas=await paintPage(doc,n,640);
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let ink=0;
      for(let i=0;i<pixels.length;i+=4){
        if(Math.min(pixels[i],pixels[i+1],pixels[i+2])<245&&++ink>3)break;
      }
      if(ink<=3)blanks.push(n);
      canvas.width=0;
    }
    page.cleanup();
    progress(n);
  }
  return blanks;
}
function printPlan(pages,removed,layout,duplex){
  const kept=Array.from({length:pages},(_,i)=>i+1).filter(n=>!removed.has(n));
  const sides=Math.ceil(kept.length/layout);
  const used=Math.ceil(sides/(duplex?2:1));
  return {kept,sides,used,saved:pages-used,layout,duplex};
}
function suggestedLayout(count,type){
  if(type==='formal'||count<2)return 1;
  return type==='slides'&&count>=4?4:2;
}
function downloadBytes(bytes,name){
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

// Keep normal pages as vector PDF content. Flatten visible annotations when
// needed, as PDF page embedding alone would omit form fields and comments.
async function composePDF(bytes,reader,plan,progress=()=>{}){
  if(!plan.kept.length)throw Error('No pages');
  const {PDFDocument,degrees,PDFName}=PDFLib;
  const source=await PDFDocument.load(bytes,{updateMetadata:false});
  if(source.getPageCount()!==reader.numPages)throw Error('Inconsistent page count');
  const output=await PDFDocument.create();
  output.setTitle('PaperWise print layout');
  const cols=plan.layout===1?1:2, rows=plan.layout===4?2:1;
  const [width,height]=plan.layout===2?[841.89,595.28]:[595.28,841.89];
  const cw=width/cols,ch=height/rows;
  const pages=plan.kept.map(n=>source.getPage(n-1));
  const embeds=[],boxes=[],slots=new Map();
  pages.forEach((page,i)=>{
    if(!page.node.Contents()||page.node.Annots()?.size())return;
    const crop=page.getCropBox();
    slots.set(i,embeds.length);embeds.push(page);
    boxes.push({left:crop.x,bottom:crop.y,right:crop.x+crop.width,top:crop.y+crop.height});
  });
  const embedded=embeds.length?await output.embedPages(embeds,boxes):[];
  let side;
  for(let i=0;i<pages.length;i++){
    const index=i%plan.layout;
    if(!index)side=output.addPage([width,height]);
    const page=pages[i],cx=(index%cols+.5)*cw,cy=height-(Math.floor(index/cols)+.5)*ch;
    const pad=plan.layout===1?0:9;
    if(slots.has(i)){
      const image=embedded[slots.get(i)],angle=((page.getRotation().angle%360)+360)%360;
      const rotated=angle===90||angle===270;
      const w=rotated?image.height:image.width,h=rotated?image.width:image.height;
      const scale=Math.min((cw-pad*2)/w,(ch-pad*2)/h);
      const x=cx+(angle===180||angle===270?1:-1)*w*scale/2;
      const y=cy+(angle===90||angle===180?1:-1)*h*scale/2;
      side.drawPage(image,{x,y,xScale:scale,yScale:scale,rotate:degrees(-angle)});
    }else if(page.node.Annots()?.size()){
      const canvas=await paintPage(reader,plan.kept[i],Math.ceil(Math.max(cw,ch)*2.5));
      const image=await output.embedJpg(canvas.toDataURL('image/jpeg',.96));
      const size=image.scaleToFit(cw-pad*2,ch-pad*2);
      side.drawImage(image,{...size,x:cx-size.width/2,y:cy-size.height/2});
      canvas.width=0;
    }
    progress(i+1);
  }
  const pref=output.catalog.getOrCreateViewerPreferences();
  pref.dict.set(PDFName.of('Duplex'),PDFName.of(plan.duplex?(width>height?'DuplexFlipShortEdge':'DuplexFlipLongEdge'):'Simplex'));
  return output.save();
}

async function sampleDocument(){
  const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const pdf=await PDFDocument.create(),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular=await pdf.embedFont(StandardFonts.Helvetica);
  const topics=[
    ['Paper on campus','Audit the print queue','Collect a week of print counts by department.'],
    ['Pages and sheets','Know the difference','One sheet can hold two printed sides.'],
    ['Double-sided printing','Use the reverse side','An eight-page assignment can fit on four sheets.'],
    ['Two pages per side','Fit more on the page','Two-up duplex printing fits four pages per sheet.'],
    ['Blank pages','Review before removing','Keep intentional blanks in formal submissions.'],
    ['Document layout','Keep your work readable','Preview the smallest text before you print.'],
    ['Department goals','Compare similar periods','Track sheets saved alongside the number of jobs.'],
    ['Class discussion','What would you change?','Choose one change for your next set of handouts.']
  ];
  for(let i=0;i<topics.length;i++){
    if(i===4)pdf.addPage([595,842]);
    const page=pdf.addPage([595,842]),green=rgb(.07,.29,.21);
    page.drawRectangle({x:0,y:0,width:595,height:842,color:rgb(.97,.98,.95)});
    page.drawText('PAPERWISE     /     CLASS HANDOUT', {x:44,y:775,font:bold,size:13,color:green});
    page.drawText(topics[i][0],{x:44,y:659,font:bold,size:36,color:green});
    page.drawText(topics[i][1],{x:44,y:594,font:regular,size:24,color:green});
    for(let j=0;j<4;j++)page.drawRectangle({x:46+j*128,y:300,width:108,height:50+50*((i+j)%4),color:rgb(.15+j*.13,.43+j*.1,.29+j*.11)});
    page.drawText(topics[i][2],{x:44,y:220,font:regular,size:16,color:green});
    page.drawText('Print practice     /     '+(i+1)+' of 8',{x:44,y:54,font:regular,size:14,color:green});
  }
  return pdf.save();
}
async function campusReport(month,jobs,goal,demo,trend){
  const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const doc=await PDFDocument.create(),normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  let page;const ink=rgb(.08,.24,.17),green=rgb(.1,.4,.26),soft=rgb(.9,.95,.9);
  function text(s,x,y,size=11,font=normal,color=ink,limit=510){
    let val=String(s).replaceAll('₹','INR ').replace(/[^ -~]/g,'?');
    if(font.widthOfTextAtSize(val,size)>limit){
      while(val.length&&font.widthOfTextAtSize(val+'...',size)>limit)val=val.slice(0,-1);
      val+='...';
    }
    page.drawText(val,{x,y:842-y,size,font,color});
  }
  function fresh(title){
    page=doc.addPage([595,842]);
    page.drawRectangle({x:0,y:739,width:595,height:103,color:ink});
    text('PaperWise    /    '+monthLabel(month)+(demo?'    /    DEMO DATA':''),36,37,12,bold,soft);
    text(title,36,77,24,bold,rgb(1,1,1));
    text('PaperWise   /   Campus sustainability report',36,809,10);
    text(String(doc.getPageCount()),537,809,10);
  }
  const t=totals(jobs);
  fresh('Monthly sustainability report');
  text(t.count+' jobs   /   '+number(t.baseline)+' baseline sheets   /   Score '+(t.score??'-')+' out of 100',36,136,12,bold);
  const metrics=[['Sheets used',number(t.used)],['Sheets saved',number(t.saved)],['Paper cost',money(t.cost)],['Cost avoided',money(t.savings)],['Paper avoided',weight(t.grams)],['Water estimate',number(t.litres)+' L'],['Carbon estimate',weight(t.carbon)+' CO2e'],['Savings goal',number(goal)+' sheets']];
  metrics.forEach(([k,v],i)=>{
    const x=36+i%2*262,y=154+Math.floor(i/2)*46;
    page.drawRectangle({x,y:842-y-43,width:258,height:43,color:soft});
    text(k,x+10,y+16,10,normal,green);text(v,x+10,y+34,13,bold,ink,236);
  });
  text('Goal progress: '+number(100*t.saved/goal)+'%   /   '+number(Math.max(goal-t.saved,0))+' sheets to go',36,360,11,bold);
  text('Six-month trend',36,401,16,bold);
  function row(values,y,heading=false){
    const pos=[36,191,237,314,391,491];
    values.forEach((v,i)=>text(v,pos[i],y,10,heading?bold:normal,ink,(pos[i+1]||569)-pos[i]-5));
  }
  row(['Month','Jobs','Used','Saved','Cost','Score'],428,true);
  trend.forEach(({key,t},i)=>row([monthLabel(key),t.count,number(t.used),number(t.saved),money(t.cost),t.score??'-'],451+22*i));
  text('Method and limits',36,612,15,bold);
  ['Baseline: one page per single-sided sheet. Score = 100 x saved / baseline, rounded.',
   'Only logged jobs count. Costs use the entered sheet price and exclude ink and service fees.',
   'Assumptions per A4 sheet: 4.9896 g of paper, 0.454 L of production water and 4.75 g CO2e.',
   'Carbon uses a cradle-to-gate average of 0.951 kg CO2e/kg. These are illustrative estimates.',
   'Sources: HP Office Paper CHP110, UN ESCAP TIID WP 02/2021, and the paper industry',
   'meta-analysis S1364032118302636. See About in PaperWise for source links.'].forEach((v,i)=>text(v,36,639+i*19,10));
  const groups=breakdown(jobs).sort((a,b)=>b.used-a.used);
  for(let i=0;i<groups.length;i++){
    if(i%24===0){fresh('Department comparison');row(['Department','Jobs','Used','Saved','Cost','Score'],145,true)}
    const g=groups[i];
    row([g.dept,g.count,number(g.used),number(g.saved),money(g.cost),g.score],172+25*(i%24));
  }
  return doc.save();
}
