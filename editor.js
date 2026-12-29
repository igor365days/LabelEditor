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
 const product=state.objects.filter(o=>o.form==="PRODUCT_NAME").map(o=>o.type==="text"?zplText(o):"").join("\n");
 const working=state.objects.filter(o=>o.form==="WORKING").map(o=>o.type==="text"?zplText(o):o.type==="barcode"?zplBarcode(o):zplLine(o)).join("\n");
 return zplHeader("PRODUCT_NAME")+product+"\n^XZ\n"+zplHeader("WORKING")+working+"\n^XZ";
}
function download(name,data,type="application/octet-stream"){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function u8(s){return new TextEncoder().encode(s);}
function padBytes(n){return new Uint8Array((512-n%512)%512);}
function tarField(value,size){const out=new Uint8Array(size),b=u8(String(value));out.set(b.slice(0,size-1));return out;}
function tarOctal(value,size){const out=new Uint8Array(size),s=Math.floor(value).toString(8).padStart(size-1,"0");out.set(u8(s.slice(-(size-1))+" "));return out;}
function tarHeader(name,size){
 const h=new Uint8Array(512);h.set(tarField(name,100),0);h.set(tarField("0000644",8),100);h.set(tarOctal(0,8),108);h.set(tarOctal(0,8),116);h.set(tarOctal(size,12),124);h.set(tarOctal(0,12),136);h.set(u8("        "),148);h[156]=48;h.set(tarField("ustar",6),257);h.set(tarField("00",2),263);h.set(tarField("label-editor",32),265);h.set(tarField("label-editor",32),297);let sum=0;for(const x of h)sum+=x;h.set(u8(sum.toString(8).padStart(6,"0")+" \0"),148);return h;
}
function makeTar(files){const base=state.template.name,expected=[base+".zpl",base+".png",base+".json"];if(files.length!==3||files.some((f,i)=>f.name!==expected[i]))throw Error("TAR V1 должен содержать ровно ZPL, PNG и JSON с одним техническим именем");const parts=[];for(const f of files){const data=f.data instanceof Uint8Array?f.data:u8(f.data),limit=f.name.endsWith(".png")?196608:f.name.endsWith(".zpl")||f.name.endsWith(".json")?4096:0;if(!limit||data.length===0||data.length>limit)throw Error("Размер файла не соответствует TAR V1: "+f.name);parts.push(tarHeader(f.name,data.length),data,padBytes(data.length));}parts.push(new Uint8Array(1024));let total=0;for(const p of parts)total+=p.length;if(total>262144)throw Error("TAR превышает допустимый размер");const out=new Uint8Array(total);let pos=0;for(const p of parts){out.set(p,pos);pos+=p.length;}return out;}
function makeManifest(){
 const prior=state.passport||{};
 const fieldMap={FN1:{name:"Наименование",type:"text",required:true},FN2:{name:"Вес",type:"weight",required:true},FN3:{name:"Состав",type:"text",required:false},FN4:{name:"Цена",type:"price",required:true},FN5:{name:"Сумма",type:"sum",required:true},FN6:{name:"Штрихкод",type:"ean13",required:true}};
 const oldFields=Array.isArray(prior.fields)?prior.fields:[];
 return{
  ...prior,
  format:"label-template",
  package_format_version:1,
  project_schema_version:1,
  metadata:{...(prior.metadata||{}),name:state.template.name,display_name:state.template.display_name,description:state.template.description},
  size:{...(prior.size||{}),width_mm:58,height_mm:60,dpi:203,width_dots:state.width,height_dots:state.height},
  fields:Object.entries(fieldMap).map(([id,value])=>({...oldFields.find(field=>field.id===id),id,...value})),
  editor:{...(prior.editor||{}),version:1,encoding:state.encoding,objects:state.objects.map(o=>({...o})),sample_data:{...state.sample},selected_object_id:state.selected||null}
 };
}

function sha256Bytes(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const bitLength=bytes.length*8,total=Math.ceil((bytes.length+9)/64)*64,data=new Uint8Array(total);data.set(bytes);data[bytes.length]=0x80;
 const dv=new DataView(data.buffer);const hi=Math.floor(bitLength/0x100000000),lo=bitLength>>>0;dv.setUint32(total-8,hi);dv.setUint32(total-4,lo);
 let Hh=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
 const rotr=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let off=0;off<total;off+=64){
  const w=new Uint32Array(64);for(let i=0;i<16;i++)w[i]=dv.getUint32(off+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2],s0=rotr(a,7)^rotr(a,18)^(a>>>3),s1=rotr(b,17)^rotr(b,19)^(b>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;}
  let [a,b,c,d,e,f,g,h]=Hh;
  for(let i=0;i<64;i++){const S1=rotr(e,6)^rotr(e,11)^rotr(e,25),ch=(e&f)^(~e&g),t1=(h+S1+ch+K[i]+w[i])>>>0,S0=rotr(a,2)^rotr(a,13)^rotr(a,22),maj=(a&b)^(a&c)^(b&c),t2=(S0+maj)>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
  Hh=Hh.map((v,i)=>(v+[a,b,c,d,e,f,g,h][i])>>>0);
 }
 const out=new Uint8Array(32),outView=new DataView(out.buffer);Hh.forEach((v,i)=>outView.setUint32(i*4,v));return out;
}
function sha256Hex(input){return [...sha256Bytes(input)].map(v=>v.toString(16).padStart(2,"0")).join("");}
function makePassportBytes(zplBytes,pngBytes){
 const passport=makeManifest();
 passport.integrity={algorithm:"sha256",zpl:sha256Hex(zplBytes),png:sha256Hex(pngBytes),json:"0".repeat(64)};
 let jsonText=JSON.stringify(passport); // Compact package JSON stays within the bounded 4 KiB controller parser limit.
 const placeholder='"json":"'+"0".repeat(64)+'"';
 if(!jsonText.includes(placeholder))throw Error("Не удалось сформировать JSON self-digest placeholder");
 const digest=sha256Hex(u8(jsonText));
 jsonText=jsonText.replace(placeholder,'"json":"'+digest+'"');
 passport.integrity.json=digest;
 return {passport,jsonText,jsonBytes:u8(jsonText)};
}
function verifyPassportIntegrity(passport,jsonBytes,zplBytes,pngBytes){
 const integrity=passport.integrity;
 if(!integrity||integrity.algorithm!=="sha256"||![integrity.zpl,integrity.png,integrity.json].every(x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x)))throw Error("Некорректный блок SHA-256 integrity");
 if(sha256Hex(zplBytes)!==integrity.zpl||sha256Hex(pngBytes)!==integrity.png)throw Error("SHA-256 не совпадает для ZPL или PNG");
 const raw=new TextDecoder("utf-8",{fatal:true}).decode(jsonBytes);
 const matches=[...raw.matchAll(/"json"\s*:\s*"([0-9a-f]{64})"/g)];
 if(matches.length!==1||matches[0][1]!==integrity.json)throw Error("Некорректное поле JSON self-digest");
 const masked=raw.slice(0,matches[0].index)+raw.slice(matches[0].index).replace(integrity.json,"0".repeat(64));
 if(sha256Hex(u8(masked))!==integrity.json)throw Error("SHA-256 JSON self-digest не совпадает");
 return true;
}

function pngChunk(type,data){
 const name=u8(type),out=new Uint8Array(12+data.length),view=new DataView(out.buffer);
 view.setUint32(0,data.length);out.set(name,4);out.set(data,8);
 view.setUint32(8+data.length,pngCrc32(out.subarray(4,8+data.length)));
 return out;
}
async function encodeMonochromePng(canvas){
 if(typeof CompressionStream!=="function")throw Error("Браузер не поддерживает сжатие PNG; обновите браузер.");
 const ctx=canvas.getContext("2d",{willReadFrequently:true}),rgba=ctx.getImageData(0,0,W,H).data;
 const stride=Math.ceil(W/8),raw=new Uint8Array((stride+1)*H);
 for(let y=0;y<H;y++){
  const row=y*(stride+1);raw[row]=0;
  for(let x=0;x<W;x++){
   const p=(y*W+x)*4;
   const gray=(rgba[p]*299+rgba[p+1]*587+rgba[p+2]*114)/1000;
   const alpha=rgba[p+3]/255;
   const luminance=gray*alpha+255*(1-alpha);
   if(luminance<160)raw[row+1+(x>>3)]|=0x80>>(x&7);
  }
 }
 const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
 const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
 const ihdr=new Uint8Array(13),v=new DataView(ihdr.buffer);
 v.setUint32(0,W);v.setUint32(4,H);ihdr[8]=1;ihdr[9]=0;ihdr[10]=0;ihdr[11]=0;ihdr[12]=0;
 const signature=new Uint8Array([137,80,78,71,13,10,26,10]);
 const chunks=[signature,pngChunk("IHDR",ihdr),pngChunk("IDAT",compressed),pngChunk("IEND",new Uint8Array(0))];
 const total=chunks.reduce((n,c)=>n+c.length,0),out=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length;}
 validatePngV1(out,W,H);
 if(out[24]!==1||out[25]!==0)throw Error("PNG должен быть строго чёрно-белым 1-bit grayscale");
 return out;
}
function canvasPreview(){
 const c=document.createElement("canvas");c.width=W;c.height=H;const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);
 state.objects.forEach(o=>{
  if(o.type==="line-h"||o.type==="line-v"){ctx.fillStyle="#000";ctx.fillRect(o.x,o.y,o.w,o.h);return;}
  if(o.type==="text"){ctx.fillStyle="#000";ctx.font=`${o.font}px Arial`;const words=displayText(o).split(/\\s+/);let line="",yy=o.y+o.font;for(const word of words){const test=line?line+" "+word:word;if(ctx.measureText(test).width>o.w&&line){ctx.fillText(line,o.x,yy);yy+=o.font*1.08;line=word;if(yy>o.y+o.h)break;}else line=test;}if(yy<=o.y+o.h)ctx.fillText(line,o.x,yy);}
  if(o.type==="barcode"){const b=eanBars(state.sample.barcode);if(!b)return;ctx.fillStyle="#000";for(let i=0;i<b.bits.length;i++)if(b.bits[i]==="1")ctx.fillRect(o.x+i*o.module,o.y,o.module,o.h);ctx.font="10px Arial";ctx.fillText(b.full,o.x,o.y+o.h+10);}
 });
 return encodeMonochromePng(c);
}
async function exportTemplateTar(){
 const v=validate(true);renderValidation();if(!v.ok){alert("Экспорт запрещён: сначала исправьте ошибки проверки.");return;}
 const name=state.template.name.trim();if(!/^[A-Za-z0-9_-]{1,47}$/.test(name)){alert("Техническое имя: 1–47 латинских букв, цифр, _ или -.");return;}
 const zpl=u8(generateZPL()),png=await canvasPreview(),packageData=makePassportBytes(zpl,png),tar=makeTar([{name:name+".zpl",data:zpl},{name:name+".png",data:png},{name:name+".json",data:packageData.jsonBytes}]);download(name+".tar",tar);$("status").textContent="Создан шаблон "+name+".tar";
}
$("templateName").value=state.template.name;$("displayName").value=state.template.display_name;$("templateDescription").value=state.template.description;
$("templateName").oninput=e=>state.template.name=e.target.value.trim();$("displayName").oninput=e=>state.template.display_name=e.target.value;$("templateDescription").oninput=e=>state.template.description=e.target.value;
for(const [id,key] of [["sampleName","name"],["sampleComposition","composition"],["sampleWeight","weight"],["samplePrice","price"],["sampleSum","sum"],["sampleBarcode","barcode"]]){$(id).value=state.sample[key];$(id).oninput=e=>{state.sample[key]=e.target.value;renderPreview();};}
$("validateBtn").onclick=()=>{validate(true);renderValidation();};$("exportTarBtn").onclick=exportTemplateTar;
$("exportBtn").onclick=()=>{const v=validate(true);renderValidation();if(!v.ok){alert("Экспорт запрещён: сначала исправьте ошибки проверки.");return;}download("58x60_V1.ZPL",generateZPL());};
$("newBtn").onclick=()=>{if(confirm("Создать новый шаблон на основе эталона V1?")){state={version:1,template:{name:"58x60_standard",display_name:"58×60 Стандарт",description:"Стандартная этикетка 58×60 мм для весового товара"},width:W,height:H,encoding:"^CI33",objects:structuredClone(DEFAULT_OBJECTS),sample:{...SAMPLE},selected:"fn3"};syncSamples();render();}};
$("saveBtn").onclick=()=>download("58x60_V1_project.json",JSON.stringify(state,null,2),"application/json");$("openBtn").onclick=()=>$("fileInput").click();
function readTarV1(buffer){
 const bytes=new Uint8Array(buffer),decoder=new TextDecoder("utf-8",{fatal:true}),entries=[];if(bytes.length>262144)throw Error("TAR превышает допустимый размер");let offset=0,zeroBlocks=0;
 const field=(h,start,length)=>{let end=start;while(end<start+length&&h[end]!==0)end++;return decoder.decode(h.subarray(start,end));};
 const octal=(h,start,length)=>{const raw=field(h,start,length).trim().replace(/^\0+/,"");if(!raw)return 0;if(!/^[0-7]+$/.test(raw))throw Error("Некорректный TAR size");return parseInt(raw,8);};
 while(offset+512<=bytes.length){
  const h=bytes.subarray(offset,offset+512);if(h.every(v=>v===0)){zeroBlocks++;offset+=512;if(zeroBlocks===2)break;continue;}
  if(zeroBlocks)throw Error("Некорректный конец TAR");
  const expected=octal(h,148,8);let sum=0;for(let i=0;i<512;i++)sum+=i>=148&&i<156?32:h[i];if(sum!==expected)throw Error("Ошибка контрольной суммы TAR");
  if(field(h,257,6)!=="ustar")throw Error("Поддерживается только POSIX ustar");
  const name=field(h,0,100),prefix=field(h,345,155),fullName=prefix?prefix+"/"+name:name,type=h[156];
  if(entries.some(entry=>entry.name===name))throw Error("Повторяющийся файл TAR");
  if(fullName.includes("/")||!name||!(type===0||type===48))throw Error("Недопустимый путь или тип TAR-записи");
  const size=octal(h,124,12),limit=name.endsWith(".zpl")?4096:name.endsWith(".png")?196608:4096,dataStart=offset+512,dataEnd=dataStart+size,paddedEnd=dataStart+Math.ceil(size/512)*512;
  if(size<=0||size>limit||dataEnd>bytes.length||paddedEnd>bytes.length)throw Error("Обрезанный или слишком большой TAR-файл");
  for(let p=dataEnd;p<paddedEnd;p++)if(bytes[p]!==0)throw Error("Некорректное заполнение TAR");
  entries.push({name,data:bytes.slice(dataStart,dataEnd)});offset=paddedEnd;
 }
 if(zeroBlocks!==2||entries.length!==3||offset!==bytes.length)throw Error("TAR должен содержать ровно три файла и два завершающих блока");
 return entries;
}
function pngCrc32(bytes){
 let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return(crc^0xffffffff)>>>0;
}
function validatePngV1(bytes,width,height){
 if(bytes.length<45||[137,80,78,71,13,10,26,10].some((v,i)=>bytes[i]!==v))throw Error("Некорректная сигнатура PNG");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let offset=8,header=false,data=false,end=false;
 while(offset+12<=bytes.length){
  const length=view.getUint32(offset),chunkEnd=offset+8+length;if(chunkEnd+4>bytes.length)throw Error("Обрезанный блок PNG");
  const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
  if(pngCrc32(bytes.subarray(offset+4,chunkEnd))!==view.getUint32(chunkEnd))throw Error("Ошибка CRC PNG: "+type);
  if(type==="IHDR"){if(header||length!==13)throw Error("Некорректный IHDR");if(view.getUint32(offset+8)!==width||view.getUint32(offset+12)!==height)throw Error("Размер PNG не совпадает с паспортом");header=true;}
  else if(type==="IDAT")data=true;
  else if(type==="IEND"){if(length!==0)throw Error("Некорректный IEND");end=true;offset=chunkEnd+4;break;}
  offset=chunkEnd+4;
 }
 if(!header||!data||!end||offset!==bytes.length)throw Error("Неполная структура PNG");
 return true;
}
function restoreTarProject(buffer,archiveName){
 const entries=readTarV1(buffer);
 const jsonEntry=entries.find(e=>e.name.endsWith(".json")),zplEntry=entries.find(e=>e.name.endsWith(".zpl")),pngEntry=entries.find(e=>e.name.endsWith(".png"));
 if(!jsonEntry||!zplEntry||!pngEntry)throw Error("Отсутствует обязательный файл TAR");
 const passport=JSON.parse(decoderText(jsonEntry.data));
 if(passport.format!=="label-template"||passport.package_format_version!==1||!Number.isInteger(passport.project_schema_version)||passport.project_schema_version<1||!passport.metadata||!passport.size||!passport.editor||!Array.isArray(passport.editor.objects))throw Error("Неподдерживаемый JSON-паспорт или версия формата");
 if(passport.project_schema_version>1)throw Error("Проект создан более новой версией схемы ("+passport.project_schema_version+"). Обновите LabelEditor; исходный файл не изменён.");
 if(passport.project_schema_version!==1)throw Error("Эта версия LabelEditor не поддерживает схему проекта "+passport.project_schema_version);
 const name=passport.metadata.name;if(!/^[A-Za-z0-9_-]{1,47}$/.test(name)||zplEntry.name!==name+".zpl"||pngEntry.name!==name+".png"||jsonEntry.name!==name+".json")throw Error("Имена файлов не совпадают с техническим идентификатором");
 if(archiveName&&archiveName!==name+".tar")throw Error("Имя TAR-архива должно совпадать с техническим идентификатором "+name);
 if(entries.map(e=>e.name).join("|")!==[name+".zpl",name+".png",name+".json"].join("|"))throw Error("Файлы TAR должны идти в порядке ZPL, PNG, JSON");
 if(typeof passport.metadata.display_name!=="string"||typeof passport.metadata.description!=="string")throw Error("Некорректные метаданные шаблона");
 verifyPassportIntegrity(passport,jsonEntry.data,zplEntry.data,pngEntry.data);
 if(!passport.size||![passport.size.width_mm,passport.size.height_mm,passport.size.dpi,passport.size.width_dots,passport.size.height_dots].every(Number.isInteger)||passport.size.width_mm<1||passport.size.width_mm>999||passport.size.height_mm<1||passport.size.height_mm>999||passport.size.dpi<1||passport.size.dpi>999||passport.size.width_dots<1||passport.size.width_dots>9999||passport.size.height_dots<1||passport.size.height_dots>9999)throw Error("Некорректные размеры или DPI в JSON");
 if(Math.abs(passport.size.width_dots-Math.round(passport.size.width_mm*passport.size.dpi/25.4))>1||Math.abs(passport.size.height_dots-Math.round(passport.size.height_mm*passport.size.dpi/25.4))>1)throw Error("Размеры в dots не согласуются с миллиметрами и DPI");
 if(passport.size.width_dots!==W||passport.size.height_dots!==H)throw Error("Эта версия редактора поддерживает редактирование только 464×480 dots");
 if(!passport.editor||passport.editor.version!==1||passport.editor.encoding!=="^CI33"||!Array.isArray(passport.editor.objects)||passport.editor.objects.length<6||passport.editor.objects.length>16)throw Error("Неподдерживаемая версия или структура макета");
 const fieldIds=(passport.fields||[]).map(x=>x.id);if(fieldIds.length!==6||new Set(fieldIds).size!==6||["FN1","FN2","FN3","FN4","FN5","FN6"].some(id=>!fieldIds.includes(id)))throw Error("JSON должен содержать ровно шесть полей FN1–FN6");
 const objectIds=new Set(),seenFns=new Set();for(const o of passport.editor.objects){if(!o.id||objectIds.has(o.id)||!["PRODUCT_NAME","WORKING"].includes(o.form)||!["text","barcode","line-h","line-v"].includes(o.type)||![o.x,o.y,o.w,o.h].every(Number.isInteger)||o.x<0||o.y<0||o.w<=0||o.h<=0||o.x+o.w>passport.size.width_dots||o.y+o.h>passport.size.height_dots)throw Error("Некорректный объект макета");objectIds.add(o.id);
  if(o.type==="text"){if(!["FN1","FN2","FN3","FN4","FN5"].includes(o.fn)||seenFns.has(o.fn)||!Number.isInteger(o.font)||o.font<1||o.font>200||typeof o.multiline!=="boolean")throw Error("Некорректный текстовый объект");}
  else if(o.type==="barcode"){if(o.fn!=="FN6"||seenFns.has(o.fn)||!Number.isInteger(o.module)||o.module<1||o.module>4)throw Error("Некорректный объект штрихкода");}
  else if(o.form!=="WORKING"||o.fn!==undefined||!Number.isInteger(o.thickness)||o.thickness<1||o.thickness>20)throw Error("Некорректный графический объект");
  if(o.fn){const expected=o.fn==="FN1"?"PRODUCT_NAME":"WORKING";if(o.form!==expected)throw Error("Неверная принадлежность FN к ZPL-форме");seenFns.add(o.fn);}
 }
 if(seenFns.size!==6)throw Error("В макете должны присутствовать FN1–FN6 ровно по одному разу");
 const png=pngEntry.data;validatePngV1(png,passport.size.width_dots,passport.size.height_dots);
 const zpl=decoderText(zplEntry.data),productStart=zpl.indexOf("^DFE:PRODUCT_NAME.ZPL"),workingStart=zpl.indexOf("^DFE:WORKING.ZPL"),productEnd=zpl.indexOf("^XZ",productStart),workingEnd=zpl.indexOf("^XZ",workingStart);if(productStart<0||workingStart<0||productEnd<0||workingEnd<0||productStart>=workingStart)throw Error("В ZPL отсутствуют обязательные формы");
 const productForm=zpl.slice(productStart,productEnd),workingForm=zpl.slice(workingStart,workingEnd),productHeader=zpl.slice(0,productStart),workingHeader=zpl.slice(productEnd+3,workingStart);if(!productForm.includes("^FN1")||/\^FN[2-6]/.test(productForm)||workingForm.includes("^FN1"))throw Error("Неверное распределение FN по формам");for(let i=2;i<=6;i++)if(!workingForm.includes("^FN"+i))throw Error("В форме WORKING отсутствует FN"+i);
 for(const header of [productHeader,workingHeader])if(!header.includes("^CI33")||!header.includes("^PW"+passport.size.width_dots)||!header.includes("^LL"+passport.size.height_dots))throw Error("Параметры ZPL не соответствуют паспорту");
 const needsProductTbn=passport.editor.objects.some(o=>o.type==="text"&&o.form==="PRODUCT_NAME"&&o.multiline),needsWorkingTbn=passport.editor.objects.some(o=>o.type==="text"&&o.form==="WORKING"&&o.multiline);if((needsProductTbn&&!productForm.includes("^TBN"))||(needsWorkingTbn&&!workingForm.includes("^TBN"))||!workingForm.includes("^BEN"))throw Error("В ZPL отсутствуют обязательные команды текста или штрихкода");
 return restorePassportModel(passport);
}
function decoderText(data){return new TextDecoder("utf-8",{fatal:true}).decode(data);}
function restoreTarProjectFromPassport(passport){if(passport.format!=="label-template"||passport.package_format_version!==1||passport.project_schema_version!==1)throw Error("Неподдерживаемая версия формата/схемы");return restorePassportModel(passport);}
function restorePassportModel(passport){const ed=passport.editor;return{version:ed.version||1,template:{...passport.metadata},width:passport.size.width_dots,height:passport.size.height_dots,encoding:ed.encoding||"^CI33",objects:ed.objects.map(o=>({...o})),sample:{...SAMPLE,...(ed.sample_data||{})},selected:ed.selected_object_id||ed.objects[0]?.id||"",passport:structuredClone(passport)};}
$("fileInput").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{if(f.name.toLowerCase().endsWith(".tar"))state=restoreTarProject(r.result,f.name);else{const x=JSON.parse(r.result);if(x.format==="label-template"){if(x.project_schema_version>1)throw Error("Проект создан более новой версией схемы. Обновите LabelEditor; исходный файл не изменён.");if(x.package_format_version!==1||x.project_schema_version!==1)throw Error("Неподдерживаемая версия формата/схемы");state=restoreTarProjectFromPassport(x);}else{if(x.width!==W||x.height!==H)throw Error("Неподдерживаемый размер");state=x;}}syncSamples();render();$("status").textContent="Проект открыт."; }catch(err){alert("Не удалось открыть проект: "+err.message);} };if(f.name.toLowerCase().endsWith(".tar"))r.readAsArrayBuffer(f);else r.readAsText(f);e.target.value="";};
function syncSamples(){state.template=state.template||{name:"58x60_standard",display_name:"58×60 Стандарт",description:"Стандартная этикетка 58×60 мм для весового товара"};$("templateName").value=state.template.name||"";$("displayName").value=state.template.display_name||"";$("templateDescription").value=state.template.description||"";for(const [id,key] of [["sampleName","name"],["sampleComposition","composition"],["sampleWeight","weight"],["samplePrice","price"],["sampleSum","sum"],["sampleBarcode","barcode"]])$(id).value=state.sample[key]||"";}
render();
