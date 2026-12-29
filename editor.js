const W = 464, H = 480;
const SCALE = 580 / W;
const SAMPLE = {
  name: "Сардельки 3 вершиками та з телятиною М'яса Гільдія в/с",
  composition: "М'ясо куряче - 32%, яловичина знежилована вищого сорту (від молодих тварин) - 22%, вода питна, жир-сирець яловичий...",
  weight: "0.567 кг.", price: "373.5 грн.", sum: "211.77 грн.", barcode: "221234560567"
};
const DEFAULT_OBJECTS = [
  {id:"fn1",name:"Наименование",fn:"FN1",form:"PRODUCT_NAME",type:"text",x:10,y:10,w:444,h:60,font:20,multiline:true},
  {id:"fn3",name:"Состав",fn:"FN3",form:"WORKING",type:"text",x:10,y:65,w:444,h:295,font:20,multiline:true},
  {id:"fn2",name:"Вес",fn:"FN2",form:"WORKING",type:"text",x:10,y:370,w:255,h:30,font:20,multiline:true},
  {id:"fn4",name:"Цена",fn:"FN4",form:"WORKING",type:"text",x:10,y:405,w:255,h:30,font:20,multiline:true},
  {id:"fn5",name:"Сумма",fn:"FN5",form:"WORKING",type:"text",x:10,y:440,w:255,h:30,font:20,multiline:true},
  {id:"fn6",name:"Штрихкод",fn:"FN6",form:"WORKING",type:"barcode",x:245,y:370,w:209,h:75,font:20,module:2},
  {id:"lh",name:"Горизонтальная линия",form:"WORKING",type:"line-h",x:10,y:360,w:444,h:2,thickness:2},
  {id:"lv",name:"Вертикальная линия",form:"WORKING",type:"line-v",x:210,y:360,w:2,h:120,thickness:2}
];
let state={version:1,template:{name:"58x60_standard",display_name:"58×60 Стандарт",description:"Стандартная этикетка 58×60 мм для весового товара"},width:W,height:H,encoding:"^CI33",objects:structuredClone(DEFAULT_OBJECTS),sample:{...SAMPLE},selected:"fn3"};
const $=id=>document.getElementById(id);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function textFor(o){const m={fn1:"name",fn2:"weight",fn3:"composition",fn4:"price",fn5:"sum"};return m[o.id]?state.sample[m[o.id]]:"";}
function displayText(o){return o.type==="text"?textFor(o):"";}
function ean13Check(first12){const s=String(first12).replace(/\D/g,"").slice(0,12);if(s.length!==12)return"";let sum=0;for(let i=0;i<12;i++)sum+=Number(s[i])*(i%2?3:1);return String((10-sum%10)%10);}
function eanBars(code12){
 const full=code12+ean13Check(code12);if(full.length!==13)return"";
 const L=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"],G=["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"],R=["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"],parity=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
 let bits="101",p=parity[Number(full[0])];for(let i=1;i<=6;i++)bits+=(p[i-1]==="L"?L:G)[Number(full[i])];bits+="01010";for(let i=7;i<=12;i++)bits+=R[Number(full[i])];bits+="101";return{bits,full};
}
function render(){renderList();renderPreview();renderProperties();renderValidation();}
function renderList(){
 $("objectList").innerHTML=state.objects.map(o=>`<div class="object-item ${o.id===state.selected?'selected':''}" data-id="${o.id}">${esc(o.name)}${o.fn?` <small>${o.fn}</small>`:""}</div>`).join("");
 document.querySelectorAll(".object-item").forEach(el=>el.onclick=()=>{state.selected=el.dataset.id;render();});
}
function renderPreview(){
 const p=$("labelPreview");p.innerHTML="";
 state.objects.forEach(o=>{
  const el=document.createElement("div");el.className=`preview-object ${o.type} ${o.id===state.selected?'selected':''}`;el.dataset.id=o.id;
  el.style.left=o.x*SCALE+"px";el.style.top=o.y*SCALE+"px";el.style.width=o.w*SCALE+"px";el.style.height=o.h*SCALE+"px";
  if(o.type==="text"){el.classList.add("text-object");el.style.fontSize=o.font*SCALE+"px";el.textContent=displayText(o);}
  else if(o.type==="line-h"||o.type==="line-v")el.style.background="#111";
  else if(o.type==="barcode"){
   const b=eanBars(state.sample.barcode);el.innerHTML="";
   if(b){const bars=document.createElement("div");bars.className="barcode-bars";[...b.bits].forEach(bit=>{const s=document.createElement("span");s.style.width=(bit==="1"?o.module:.7)*SCALE+"px";s.style.background=bit==="1"?"#111":"#fff";bars.appendChild(s);});el.appendChild(bars);const cap=document.createElement("div");cap.className="barcode-caption";cap.textContent=b.full;el.appendChild(cap);}
  }
  el.onmousedown=ev=>{if(ev.target.classList.contains("resize-handle"))return;startDrag(ev,o);};
  if(o.id===state.selected)["nw","n","ne","e","se","s","sw","w"].forEach(dir=>{const h=document.createElement("div");h.className="resize-handle "+dir;h.dataset.dir=dir;h.onmousedown=ev=>{ev.stopPropagation();startResize(ev,o,dir);};el.appendChild(h);});
  p.appendChild(el);
 });
}
let drag=null;
function startDrag(ev,o){state.selected=o.id;renderProperties();renderList();drag={o,sx:ev.clientX,sy:ev.clientY,ox:o.x,oy:o.y};window.onmousemove=moveDrag;window.onmouseup=endDrag;}
function moveDrag(ev){if(!drag)return;const dx=(ev.clientX-drag.sx)/SCALE,dy=(ev.clientY-drag.sy)/SCALE;drag.o.x=Math.round(clamp(drag.ox+dx,0,W-drag.o.w));drag.o.y=Math.round(clamp(drag.oy+dy,0,H-drag.o.h));renderPreview();renderProperties();renderValidation();}
let resize=null;
function startResize(ev,o,dir){state.selected=o.id;resize={o,dir,sx:ev.clientX,sy:ev.clientY,ox:o.x,oy:o.y,ow:o.w,oh:o.h};window.onmousemove=moveResize;window.onmouseup=endResize;}
function moveResize(ev){
 if(!resize)return;const o=resize.o,dx=(ev.clientX-resize.sx)/SCALE,dy=(ev.clientY-resize.sy)/SCALE,minW=8,minH=8;let x=resize.ox,y=resize.oy,w=resize.ow,h=resize.oh;
 if(resize.dir.includes("e"))w=resize.ow+dx;if(resize.dir.includes("s"))h=resize.oh+dy;if(resize.dir.includes("w")){x=resize.ox+dx;w=resize.ow-dx;}if(resize.dir.includes("n")){y=resize.oy+dy;h=resize.oh-dy;}
 if(w<minW){x+=w-minW;w=minW;}if(h<minH){y+=h-minH;h=minH;}
 x=Math.round(clamp(x,0,W-minW));y=Math.round(clamp(y,0,H-minH));w=Math.round(clamp(w,minW,W-x));h=Math.round(clamp(h,minH,H-y));o.x=x;o.y=y;o.w=w;o.h=h;renderPreview();renderProperties();renderValidation();
}
function endResize(){resize=null;window.onmousemove=null;window.onmouseup=null;}
function endDrag(){drag=null;window.onmousemove=null;window.onmouseup=null;}
function renderProperties(){
 const o=state.objects.find(x=>x.id===state.selected);if(!o){$("properties").innerHTML="<div class='hint'>Выберите объект.</div>";return;}
 let html=`<div class="property-group"><div class="property-title">${esc(o.name)}</div><div class="hint">Поле: ${o.fn||"графика"} · Форма: ${o.form}</div></div><div class="field-grid">${num("X","x",o.x)}${num("Y","y",o.y)}${num("Ширина","w",o.w)}${num("Высота","h",o.h)}</div>`;
 if(o.type==="text")html+=`<label>Размер шрифта<input id="prop_font" type="number" min="1" max="60" value="${o.font}"></label><label class="disabled">Многострочный режим<input type="checkbox" checked disabled></label>`;
 if(o.type==="barcode")html+='<label>Тип<select disabled><option>EAN-13</option></select></label>'+ `<label>Размер (module width)<input id="prop_module" type="number" min="1" max="4" value="${o.module}"></label>`;
 if(o.type.startsWith("line"))html+=`<label>Толщина<input id="prop_thickness" type="number" min="1" max="10" value="${o.thickness}"></label>`;
 $("properties").innerHTML=html;bindNumber("prop_x","x",o);bindNumber("prop_y","y",o);bindNumber("prop_w","w",o);bindNumber("prop_h","h",o);
 if($("prop_font"))$("prop_font").oninput=e=>{o.font=clamp(+e.target.value||1,1,60);constrain(o);render();};
 if($("prop_module"))$("prop_module").oninput=e=>{o.module=clamp(+e.target.value||1,1,4);render();};
 if($("prop_thickness"))$("prop_thickness").oninput=e=>{o.thickness=clamp(+e.target.value||1,1,10);render();};
}
function num(label,key,val){return `<label>${label}<input id="prop_${key}" type="number" min="0" value="${val}"></label>`;}
function bindNumber(id,key,o){const el=$(id);if(!el)return;el.oninput=()=>{o[key]=Math.round(+el.value||0);constrain(o);render();};}
function constrain(o){o.w=clamp(o.w,1,W);o.h=clamp(o.h,1,H);o.x=clamp(o.x,0,W-o.w);o.y=clamp(o.y,0,H-o.h);}
function renderValidation(){const v=validate(false);$("validation").innerHTML=v.items.map(x=>`<div class="check-row ${x.ok?'ok':'err'}">${x.ok?'✓':'✗'} ${esc(x.text)}</div>`).join("");}
function validate(showStatus=true){
 const items=[],ids=state.objects.map(o=>o.id),required=["fn1","fn2","fn3","fn4","fn5","fn6"];
 items.push({ok:state.width===464&&state.height===480,text:"Размер этикетки 464×480 dots"},{ok:state.encoding==="^CI33",text:"^CI33"},{ok:required.every(id=>ids.includes(id)),text:"FN1…FN6"},{ok:state.objects.find(o=>o.id==="fn1")?.form==="PRODUCT_NAME",text:"PRODUCT_NAME.ZPL / FN1"});
 for(const [id,fn] of [["fn2","FN2"],["fn3","FN3"],["fn4","FN4"],["fn5","FN5"]])items.push({ok:state.objects.some(o=>o.form==="WORKING"&&o.id===id&&o.fn===fn),text:"WORKING.ZPL / "+fn});
 items.push({ok:state.objects.find(o=>o.id==="fn6")?.type==="barcode",text:"FN6 = EAN-13"},{ok:state.objects.filter(o=>o.type==="text").every(o=>o.multiline),text:"Длинные текстовые поля используют ^TBN"},{ok:state.objects.every(o=>o.x>=0&&o.y>=0&&o.x+o.w<=W&&o.y+o.h<=H),text:"Все объекты внутри 464×480"});
 const ok=items.every(x=>x.ok);if(showStatus)$("status").textContent=ok?"Шаблон проверен: ошибок не обнаружено.":"Проверка не пройдена.";return{ok,items};
}
function zplHeader(form){return `^XA\n^PW464\n^LL480\n^CI33\n\n^DFE:${form}.ZPL\n\n`;}
function zplText(o){return `^FO${o.x},${o.y}\n^A0N,${o.font},${o.font}\n^TBN,${o.w},${o.h}\n^${o.fn}\n^FS\n`;}
function zplLine(o){return o.type==="line-h"?`^FO${o.x},${o.y}\n^GB${o.w},0,${o.thickness}\n^FS\n`:`^FO${o.x},${o.y}\n^GB0,${o.h},${o.thickness}\n^FS\n`;}
function zplBarcode(o){return `^FO${o.x},${o.y}\n^BY${o.module},2,${o.h}\n^BEN,${o.h},Y,N\n^FN6\n^FS\n`;}
function generateZPL(){
 const product=state.objects.filter(o=>o.form==="PRODUCT_NAME").map(o=>o.type==="text"?zplText(o):"").join("");
 const working=state.objects.filter(o=>o.form==="WORKING").map(o=>o.type==="text"?zplText(o):o.type==="barcode"?zplBarcode(o):zplLine(o)).join("");
 return zplHeader("PRODUCT_NAME")+product+"\n^XZ\n\n"+zplHeader("WORKING")+working+"\n^XZ\n";
}
function download(name,data,type="application/octet-stream"){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function u8(s){return new TextEncoder().encode(s);}
function padBytes(n){return new Uint8Array((512-n%512)%512);}
function tarField(value,size){const out=new Uint8Array(size),b=u8(String(value));out.set(b.slice(0,size-1));return out;}
function tarOctal(value,size){const out=new Uint8Array(size),s=Math.floor(value).toString(8).padStart(size-1,"0");out.set(u8(s.slice(-(size-1))+" "));return out;}
function tarHeader(name,size){
 const h=new Uint8Array(512);h.set(tarField(name,100),0);h.set(tarField("0000644",8),100);h.set(tarOctal(0,8),108);h.set(tarOctal(0,8),116);h.set(tarOctal(size,12),124);h.set(tarOctal(Math.floor(Date.now()/1000),12),136);h.set(u8("        "),148);h[156]=48;h.set(tarField("ustar",6),257);h.set(tarField("00",2),263);h.set(tarField("label-editor",32),265);h.set(tarField("label-editor",32),297);let sum=0;for(const x of h)sum+=x;h.set(u8(sum.toString(8).padStart(6,"0")+" \0"),148);return h;
}
function makeTar(files){const parts=[];for(const f of files){const data=f.data instanceof Uint8Array?f.data:u8(f.data);parts.push(tarHeader(f.name,data.length),data,padBytes(data.length));}parts.push(new Uint8Array(1024));let total=0;for(const p of parts)total+=p.length;const out=new Uint8Array(total);let pos=0;for(const p of parts){out.set(p,pos);pos+=p.length;}return out;}
function makeManifest(){const fieldMap={FN1:{name:"Наименование",type:"text",required:true},FN2:{name:"Вес",type:"weight",required:true},FN3:{name:"Состав",type:"text",required:false},FN4:{name:"Цена",type:"price",required:true},FN5:{name:"Сумма",type:"sum",required:true},FN6:{name:"Штрихкод",type:"ean13",required:true}};return{format:"label-template",version:1,name:state.template.name,display_name:state.template.display_name,description:state.template.description,size:{width_mm:58,height_mm:60,dpi:203},fields:Object.entries(fieldMap).map(([id,v])=>({id,...v}))};}
function canvasPreview(){
 const c=document.createElement("canvas");c.width=W;c.height=H;const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
 state.objects.forEach(o=>{
  if(o.type==="line-h"||o.type==="line-v"){ctx.fillStyle="#111";ctx.fillRect(o.x,o.y,o.w,o.h);return;}
  if(o.type==="text"){ctx.fillStyle="#111";ctx.font=`${o.font}px Arial`;const words=displayText(o).split(/\s+/);let line="",yy=o.y+o.font;for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>o.w&&line){ctx.fillText(line,o.x,yy);yy+=o.font*1.08;line=word;if(yy>o.y+o.h)break;}else line=test;}if(yy<=o.y+o.h)ctx.fillText(line,o.x,yy);}
  if(o.type==="barcode"){const b=eanBars(state.sample.barcode);if(!b)return;ctx.fillStyle="#111";for(let i=0;i<b.bits.length;i++)if(b.bits[i]==="1")ctx.fillRect(o.x+i*o.module,o.y,o.module,o.h);ctx.font="10px Arial";ctx.fillText(b.full,o.x,o.y+o.h+10);}
 });
 return new Promise(resolve=>c.toBlob(blob=>{const r=new FileReader();r.onload=()=>resolve(new Uint8Array(r.result));r.readAsArrayBuffer(blob);},"image/png"));
}
async function exportTemplateTar(){
 const v=validate(true);renderValidation();if(!v.ok){alert("Экспорт запрещён: сначала исправьте ошибки проверки.");return;}
 const name=state.template.name.trim();if(!/^[A-Za-z0-9_-]+$/.test(name)){alert("Техническое имя должно содержать только латинские буквы, цифры, _ и -.");return;}
 const png=await canvasPreview(),manifest=JSON.stringify(makeManifest(),null,2),tar=makeTar([{name:name+".zpl",data:u8(generateZPL())},{name:name+".png",data:png},{name:name+".json",data:u8(manifest)}]);download(name+".tar",tar);$("status").textContent="Создан шаблон "+name+".tar";
}
$("templateName").value=state.template.name;$("displayName").value=state.template.display_name;$("templateDescription").value=state.template.description;
$("templateName").oninput=e=>state.template.name=e.target.value.trim();$("displayName").oninput=e=>state.template.display_name=e.target.value;$("templateDescription").oninput=e=>state.template.description=e.target.value;
for(const [id,key] of [["sampleName","name"],["sampleComposition","composition"],["sampleWeight","weight"],["samplePrice","price"],["sampleSum","sum"],["sampleBarcode","barcode"]]){$(id).value=state.sample[key];$(id).oninput=e=>{state.sample[key]=e.target.value;renderPreview();};}
$("validateBtn").onclick=()=>{validate(true);renderValidation();};$("exportTarBtn").onclick=exportTemplateTar;
$("exportBtn").onclick=()=>{const v=validate(true);renderValidation();if(!v.ok){alert("Экспорт запрещён: сначала исправьте ошибки проверки.");return;}download("58x60_V1.ZPL",generateZPL());};
$("newBtn").onclick=()=>{if(confirm("Создать новый шаблон на основе эталона V1?")){state={version:1,template:{name:"58x60_standard",display_name:"58×60 Стандарт",description:"Стандартная этикетка 58×60 мм для весового товара"},width:W,height:H,encoding:"^CI33",objects:structuredClone(DEFAULT_OBJECTS),sample:{...SAMPLE},selected:"fn3"};syncSamples();render();}};
$("saveBtn").onclick=()=>download("58x60_V1_project.json",JSON.stringify(state,null,2),"application/json");$("openBtn").onclick=()=>$("fileInput").click();
$("fileInput").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const x=JSON.parse(r.result);if(x.width!==W||x.height!==H)throw Error("Неподдерживаемый размер");state=x;syncSamples();render();$("status").textContent="Проект открыт.";}catch(err){alert("Не удалось открыть проект: "+err.message);}};r.readAsText(f);e.target.value="";};
function syncSamples(){state.template=state.template||{name:"58x60_standard",display_name:"58×60 Стандарт",description:"Стандартная этикетка 58×60 мм для весового товара"};$("templateName").value=state.template.name||"";$("displayName").value=state.template.display_name||"";$("templateDescription").value=state.template.description||"";for(const [id,key] of [["sampleName","name"],["sampleComposition","composition"],["sampleWeight","weight"],["samplePrice","price"],["sampleSum","sum"],["sampleBarcode","barcode"]])$(id).value=state.sample[key]||"";}
render();


/* Portable template package V1: canonical manifest and lossless TAR round-trip. */
function makeManifest(){
 const base=structuredClone(state.importedManifest||{});
 const fieldMap=[
  {id:"FN1",name:"Наименование",type:"text",required:true},
  {id:"FN2",name:"Вес",type:"weight",required:true},
  {id:"FN3",name:"Состав",type:"text",required:false},
  {id:"FN4",name:"Цена",type:"price",required:true},
  {id:"FN5",name:"Сумма",type:"sum",required:true},
  {id:"FN6",name:"Штрихкод",type:"ean13",required:true}
 ];
 base.format="label-template";
 base.version=1;
 base.schema_version=1;
 base.name=state.template.name;
 base.display_name=state.template.display_name;
 base.description=state.template.description;
 base.size={...(base.size||{}),width_mm:58,height_mm:60,dpi:203,width_dots:W,height_dots:H};
 base.fields=fieldMap.map(field=>{
  const old=(base.fields||[]).find(x=>x.id===field.id);
  return {...(old||{}),...field};
 });
 base.editor={
  ...(base.editor||{}),
  canvas:{...((base.editor||{}).canvas||{}),width_dots:W,height_dots:H,unit:"dots"},
  encoding:state.encoding,
  objects:state.objects.map(o=>({...o})),
  sample_data:{...state.sample},
  selected_object_id:state.selected||null
 };
 return base;
}
function readTarString(bytes,start,length){
 let end=start;while(end<start+length&&bytes[end]!==0)end++;
 return new TextDecoder().decode(bytes.subarray(start,end));
}
function readTarOctal(bytes,start,length){
 const s=readTarString(bytes,start,length).trim().replace(/\0.*$/,"");
 if(!s)return 0;
 if(!/^[0-7]+$/.test(s))throw Error("Некорректное числовое поле TAR");
 return parseInt(s,8);
}
function parseTemplateTar(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.length<1536||bytes.length>4*1024*1024)throw Error("Недопустимый размер TAR");
 const files=new Map();let offset=0,ended=false;
 while(offset+512<=bytes.length){
  const h=bytes.subarray(offset,offset+512);
  if(h.every(v=>v===0)){ended=true;break;}
  const stored=readTarOctal(h,148,8);let sum=0;
  for(let i=0;i<512;i++)sum+=i>=148&&i<156?32:h[i];
  if(sum!==stored)throw Error("Ошибка контрольной суммы заголовка TAR");
  const name=readTarString(h,0,100),prefix=readTarString(h,345,155);
  const full=prefix?prefix+"/"+name:name;
  const size=readTarOctal(h,124,12),type=h[156];
  if(full.includes("/")||full==="."||full===".."||!name)throw Error("В архиве разрешены только файлы в корне");
  if(type!==0&&type!==48)throw Error("В архиве обнаружен неподдерживаемый тип записи");
  if(size>2*1024*1024||offset+512+size>bytes.length)throw Error("Некорректный размер файла в TAR");
  if(files.has(full))throw Error("Повторяющийся файл в TAR");
  files.set(full,bytes.slice(offset+512,offset+512+size));
  offset+=512+Math.ceil(size/512)*512;
 }
 if(!ended)throw Error("Отсутствует завершающий блок TAR");
 if(files.size!==3)throw Error("TAR должен содержать ровно три файла");
 return files;
}
function pngCrc32(bytes){
 let crc=0xffffffff;
 for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
function validatePng(bytes){
 if(bytes.length<45||[137,80,78,71,13,10,26,10].some((v,i)=>bytes[i]!==v))throw Error("PNG имеет неверную сигнатуру");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let offset=8,width=0,height=0,seenHeader=false,seenEnd=false,seenData=false;
 while(offset+12<=bytes.length){
  const length=view.getUint32(offset);
  const end=offset+8+length;
  if(end+4>bytes.length)throw Error("PNG содержит усечённый блок");
  const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
  if(pngCrc32(bytes.subarray(offset+4,end))!==view.getUint32(end))throw Error("Ошибка CRC в PNG: "+type);
  if(type==="IHDR"){
   if(seenHeader||length!==13)throw Error("Некорректный IHDR");
   width=view.getUint32(offset+8);height=view.getUint32(offset+12);seenHeader=true;
  }else if(type==="IDAT")seenData=true;
  else if(type==="IEND"){if(length!==0)throw Error("Некорректный IEND");seenEnd=true;offset=end+4;break;}
  offset=end+4;
 }
 if(!seenHeader||!seenData||!seenEnd||offset!==bytes.length)throw Error("Неполная структура PNG");
 if(width!==W||height!==H)throw Error("Размер PNG должен быть 464×480");
 return true;
}
function manifestNameFromFiles(files){const entry=[...files.keys()].find(n=>n.endsWith(".json"));return entry?entry.slice(0,-5):"";}
function validatePackageFiles(files){
 const jsonBytes=files.get(manifestNameFromFiles(files)+".json");
 if(!jsonBytes)throw Error("JSON не найден");
 const manifest=JSON.parse(new TextDecoder().decode(jsonBytes));
 if(manifest.format!=="label-template"||manifest.version!==1||manifest.schema_version!==1)throw Error("Неподдерживаемая версия формата или схемы JSON");
 if(!/^[A-Za-z0-9_-]+$/.test(manifest.name||""))throw Error("Недопустимое техническое имя шаблона");
 const expected=[manifest.name+".zpl",manifest.name+".png",manifest.name+".json"];
 if(files.size!==3||expected.some(n=>!files.has(n))||[...files.keys()].some(n=>!expected.includes(n)))throw Error("Имена файлов должны совпадать с name в JSON");
 const size=manifest.size||{};
 if(size.width_mm!==58||size.height_mm!==60||size.dpi!==203||size.width_dots!==W||size.height_dots!==H)throw Error("Неподдерживаемые размеры этикетки");
 if(!manifest.editor||!Array.isArray(manifest.editor.objects))throw Error("В JSON отсутствует полное описание макета editor.objects");
 const fieldIds=new Set((manifest.fields||[]).map(x=>x.id));
 for(let i=1;i<=6;i++)if(!fieldIds.has("FN"+i))throw Error("В JSON отсутствует описание поля FN"+i);
 const zpl=new TextDecoder().decode(files.get(manifest.name+".zpl"));
 if(!zpl.includes("^DFE:PRODUCT_NAME.ZPL")||!zpl.includes("^DFE:WORKING.ZPL"))throw Error("В ZPL должны присутствовать обе формы");
 for(let i=1;i<=6;i++)if(!zpl.includes("^FN"+i))throw Error("В ZPL отсутствует FN"+i);
 validatePng(files.get(manifest.name+".png"));
 return manifest;
}
function restoreManifest(manifest){
 const canvas=manifest.editor.canvas||{};
 if(canvas.width_dots!==W||canvas.height_dots!==H)throw Error("Неподдерживаемый размер макета");
 if(!Array.isArray(manifest.editor.objects)||!manifest.editor.objects.length)throw Error("Макет не содержит объектов");
 const objects=manifest.editor.objects.map(o=>({...o}));
 const allowed=new Set(["text","barcode","line-h","line-v"]);
 for(const o of objects){
  if(!o.id||!allowed.has(o.type)||![o.x,o.y,o.w,o.h].every(Number.isFinite))throw Error("Некорректный объект макета");
  if(o.x<0||o.y<0||o.w<=0||o.h<=0||o.x+o.w>W||o.y+o.h>H)throw Error("Объект выходит за границы этикетки");
  if(o.form!=="PRODUCT_NAME"&&o.form!=="WORKING")throw Error("Не задана форма объекта");
 }
 state={
  version:1,
  template:{name:manifest.name,display_name:manifest.display_name||manifest.name,description:manifest.description||""},
  width:W,height:H,encoding:manifest.editor.encoding||"^CI33",
  objects,sample:{...SAMPLE,...(manifest.editor.sample_data||{})},selected:manifest.editor.selected_object_id||objects[0].id,
  importedManifest:structuredClone(manifest)
 };
 syncSamples();render();
}
async function importTemplateTar(buffer){
 const files=parseTemplateTar(buffer);
 const jsonEntry=[...files.entries()].find(([n])=>n.endsWith(".json"));
 if(!jsonEntry)throw Error("JSON не найден");
 const manifest=JSON.parse(new TextDecoder().decode(jsonEntry[1]));
 const expectedName=manifest.name;
 if(!expectedName)throw Error("В JSON отсутствует name");
 const expected=[expectedName+".zpl",expectedName+".png",expectedName+".json"];
 if(files.size!==3||expected.some(n=>!files.has(n))||[...files.keys()].some(n=>!expected.includes(n)))throw Error("Состав TAR не соответствует имени шаблона");
 validatePackageFiles(files);
 restoreManifest(manifest);
 $("status").textContent="TAR-пакет "+manifest.name+" успешно открыт.";
}
const previousProjectInputHandler=$("fileInput").onchange;
$("fileInput").accept=".tar,.json,application/x-tar,application/json";
$("fileInput").onchange=async e=>{
 const f=e.target.files&&e.target.files[0];if(!f)return;
 try{
  if(/\.tar$/i.test(f.name))await importTemplateTar(await f.arrayBuffer());
  else{
   const x=JSON.parse(await f.text());
   if(x.format==="label-template")restoreManifest(x);
   else{
    if(x.width!==W||x.height!==H)throw Error("Неподдерживаемый размер проекта");
    state=x;state.importedManifest=null;syncSamples();render();
   }
   $("status").textContent="Проект открыт.";
  }
 }catch(err){alert("Не удалось открыть файл: "+err.message);}
 finally{e.target.value="";}
};
