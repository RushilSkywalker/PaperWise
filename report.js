// Small, offline PDF writer for a single A4 page using standard PDF fonts.
function reportData(input, result, date) {
  const commands = [];
  const ink='0.08 0.20 0.16', green='0.10 0.39 0.26', muted='0.28 0.37 0.32';
  const box=(x,y,w,h,c)=>commands.push(c+' rg '+x+' '+(842-y-h)+' '+w+' '+h+' re f');
  function text(x,y,str,size=11,bold=false,color=ink){
    const value=String(str).replace(/₹/g,'INR ').replace(/[^ -~]/g,' ').replace(/[()\\]/g,'\\$&');
    commands.push('BT /'+(bold?'B':'R')+' '+size+' Tf '+color+' rg '+x+' '+(842-y)+' Td ('+value+') Tj ET');
  }
  const title=(y,value)=>text(40,y,value,15,true);
  box(0,0,595,842,'1 1 1');
  box(0,0,595,117,ink);
  text(40,40,'PaperWise',17,true,'0.7 0.91 0.73');
  text(40,85,periodName(input.months)+' paper savings',28,true,'1 1 1');
  text(461,39,date,10,false,'1 1 1');
  const group=input.mode==='individual'?'Individual':'Institution ('+number(input.people)+' people)';
  text(40,150,group+'   /   '+optionName(input.target)+' comparison',12,true,green);
  text(40,173,input.pages+' pages per document   |   '+input.copies+' copies   |   '+input.jobs+' documents per person per month',11);
  text(40,193,'Paper cost per sheet: '+money(input.price)+'   |   '+input.months+(input.months===1?' month':' months'),11);
  box(40,214,515,84,'0.91 0.96 0.92');
  [ ['Sheets saved',number(result.saved)],['Money saved',money(result.savings)],['Weight avoided',weight(result.grams)] ].forEach(([label,v],i)=>{
    const x=[53,211,420][i];
    text(x,241,label,11,false,green);
    text(x,272,v,v.length>13?12:v.length>9?15:20,true);
  });
  title(335,'Paper usage');
  text(430,335,result.reduction+'% less paper',13,true,green);
  function bar(y,label,count,cost,color){
    text(40,y,label,11,true);
    text(321,y,sheets(count),9);
    text(442,y,money(cost),9);
    box(40,y+11,515,9,'0.94 0.96 0.94');
    box(40,y+11,515*count/result.current,9,color);
  }
  bar(369,'Current: '+sideText(input.sides)+', '+layoutText(input.layout),result.current,result.cost,'0.6 0.73 0.65');
  bar(421,'Proposed: double-sided, '+layoutText(result.goal),result.after,result.newCost,green);
  title(490,'Recommendations');
  let y=519;
  for(const tip of recommendations(input,result)){
    let line='-';
    for(const word of tip.split(' ')){
      if(line.length+word.length>92){text(40,y,line,11);line=' ';y+=15}
      line+=' '+word;
    }
    text(40,y,line,11);y+=22;
  }
  box(40,687,515,1,'0.84 0.89 0.85');
  text(40,711,'About this estimate',11,true,green);
  text(40,733,'Each copy starts on a new sheet. Annual estimates assume 12 identical months.',10,false,muted);
  text(40,749,'Costs are per physical sheet and exclude ink and service fees. Actual savings may vary.',10,false,muted);
  text(40,765,'A4 at 80 g/m2 weighs 4.9896 g per sheet. Source: HP Office Paper CHP110 specifications.',10,false,muted);
  text(40,803,'PaperWise    /    Paper savings calculator',10,true,green);
  const stream=commands.join('\n')+'\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'
  ];
  let pdf='%PDF-1.4\n',xref='xref\n0 7\n0000000000 65535 f \n';
  objects.forEach((obj,i)=>{
    xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
    pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';
  });
  return pdf+xref+'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n';
}
function exportPDF(input, result){
  const date=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const file=new Blob([reportData(input,result,date)],{type:'application/pdf'});
  const url=URL.createObjectURL(file);
  const link=document.createElement('a');
  link.href=url;link.download='PaperWise-'+periodName(input.months)+'.pdf';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
