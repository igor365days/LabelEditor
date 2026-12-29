const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync("editor.js", "utf8");
const start = source.indexOf("function zplHeader(form)");
const end = source.indexOf("function canvasPreview()");
assert(start >= 0 && end > start, "export and TAR helpers must be present");
const helpers = source.slice(start, end);

const state = {
  template: { name: "58x60_standard", display_name: "58×60 Стандарт", description: "Test" },
  width: 464, height: 480, encoding: "^CI33",
  objects: [
    {id:"fn1",name:"Наименование",fn:"FN1",form:"PRODUCT_NAME",type:"text",x:10,y:10,w:444,h:60,font:20,multiline:true},
    {id:"fn3",name:"Состав",fn:"FN3",form:"WORKING",type:"text",x:10,y:65,w:444,h:295,font:20,multiline:true},
    {id:"fn2",name:"Вес",fn:"FN2",form:"WORKING",type:"text",x:10,y:370,w:255,h:30,font:20,multiline:true},
    {id:"fn4",name:"Цена",fn:"FN4",form:"WORKING",type:"text",x:10,y:405,w:255,h:30,font:20,multiline:true},
    {id:"fn5",name:"Сумма",fn:"FN5",form:"WORKING",type:"text",x:10,y:440,w:255,h:30,font:20,multiline:true},
    {id:"fn6",name:"Штрихкод",fn:"FN6",form:"WORKING",type:"barcode",x:245,y:370,w:209,h:75,font:20,module:2},
    {id:"lh",name:"Горизонтальная линия",form:"WORKING",type:"line-h",x:10,y:360,w:444,h:2,thickness:2},
    {id:"lv",name:"Вертикальная линия",form:"WORKING",type:"line-v",x:210,y:360,w:2,h:120,thickness:2}
  ]
};
const context = { state, TextEncoder, Uint8Array, Date, Object, Math, String, JSON };
vm.runInNewContext(helpers + "\nthis.api={generateZPL,makeManifest,makeTar};", context);
const { generateZPL, makeManifest, makeTar } = context.api;

function readString(bytes, start, length) {
  let end = start;
  while (end < start + length && bytes[end] !== 0) end++;
  return Buffer.from(bytes.subarray(start, end)).toString("utf8");
}
function readOctal(bytes, start, length) {
  const value = readString(bytes, start, length).trim();
  return value ? parseInt(value, 8) : 0;
}
function inspectTar(bytes) {
  const entries = [];
  let offset = 0;
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every(byte => byte === 0)) break;
    const expected = readOctal(header, 148, 8);
    let actual = 0;
    for (let i = 0; i < 512; i++) actual += i >= 148 && i < 156 ? 32 : header[i];
    assert.equal(actual, expected, "ustar header checksum");
    assert.equal(readString(header, 257, 6), "ustar");
    const name = readString(header, 0, 100);
    const size = readOctal(header, 124, 12);
    const begin = offset + 512;
    entries.push({ name, data: bytes.subarray(begin, begin + size) });
    offset = begin + Math.ceil(size / 512) * 512;
  }
  assert.equal(bytes.length - offset, 1024, "two terminal zero blocks");
  return entries;
}

const zpl = generateZPL();
assert.match(zpl, /\\^DFE:PRODUCT_NAME\\.ZPL/);
assert.match(zpl, /\\^DFE:WORKING\\.ZPL/);
for (let i = 1; i <= 6; i++) assert.ok(zpl.includes("^FN" + i), "FN" + i);
assert.ok(!zpl.includes("^FNFN"), "FN prefix must not be duplicated");
assert.ok(zpl.indexOf("^DFE:PRODUCT_NAME.ZPL") < zpl.indexOf("^DFE:WORKING.ZPL"));

const passport = makeManifest();
assert.equal(passport.format, "label-template");
assert.equal(passport.version, 1);
assert.deepEqual(JSON.parse(JSON.stringify(passport.size)), {
  width_mm: 58, height_mm: 60, dpi: 203, width_dots: 464, height_dots: 480
});
assert.equal(passport.metadata.name, "58x60_standard");
assert.deepEqual(JSON.parse(JSON.stringify(passport.fields.map(field => field.id))), ["FN1","FN2","FN3","FN4","FN5","FN6"]);
assert.equal(passport.editor.objects.length, state.objects.length);
assert.deepEqual(JSON.parse(JSON.stringify(passport.editor.objects.map(object => object.form))), state.objects.map(object => object.form));

const pngFixture = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,1,208,0,0,1,224]);
const archive = makeTar([
  { name: "58x60_standard.zpl", data: new TextEncoder().encode(zpl) },
  { name: "58x60_standard.png", data: pngFixture },
  { name: "58x60_standard.json", data: new TextEncoder().encode(JSON.stringify(passport)) }
]);
const entries = inspectTar(archive);
assert.deepEqual(entries.map(entry => entry.name), [
  "58x60_standard.zpl", "58x60_standard.png", "58x60_standard.json"
]);
assert.equal(JSON.parse(Buffer.from(entries[2].data).toString("utf8")).editor.objects.length, state.objects.length);
console.log("LabelEditor TAR V1 contract checks passed.");
