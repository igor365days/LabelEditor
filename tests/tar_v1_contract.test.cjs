const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const zlib = require("node:zlib");

const source = fs.readFileSync("editor.js", "utf8");
const start = source.indexOf("function zplHeader(form)");
const end = source.indexOf("function canvasPreview()");
assert(start >= 0 && end > start, "export and TAR helpers must be present");
const helpers = source.slice(start, end);

const state = {
  template: { name: "58x60_standard", display_name: "58×60 Стандарт", description: "Test" },
  width: 464, height: 480, encoding: "^CI33",
  sample: { name: "Sample", weight: "1.000", composition: "Test", price: "10.00", sum: "10.00", barcode: "123456789012" },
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
state.objects[0].future_object_property = { preserve: true };
state.passport = { future_top_level: "keep", metadata: { future_metadata: "keep" }, editor: { future_editor: "keep" }, fields: [{ id: "FN1", future_field: "keep" }] };
const context = { state, TextEncoder, Uint8Array, DataView, Date, Object, Math, String, JSON };
vm.runInNewContext(helpers + "\nthis.api={generateZPL,makeManifest,makeTar,makePassportBytes,sha256Hex};", context);
const { generateZPL, makeManifest, makeTar, makePassportBytes, sha256Hex } = context.api;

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
assert.match(zpl, /\^DFE:PRODUCT_NAME\.ZPL/);
assert.match(zpl, /\^DFE:WORKING\.ZPL/);
for (let i = 1; i <= 6; i++) assert.ok(zpl.includes("^FN" + i), "FN" + i);
assert.ok(!zpl.includes("^FNFN"), "FN prefix must not be duplicated");
assert.ok(zpl.indexOf("^DFE:PRODUCT_NAME.ZPL") < zpl.indexOf("^DFE:WORKING.ZPL"));
assert.ok(zpl.includes("^PW464") && zpl.includes("^LL480") && zpl.includes("^CI33"));
assert.ok(zpl.includes("^TBN") && zpl.includes("^BEN"));
const referenceZpl = fs.readFileSync("58x60_V1_initial.ZPL", "utf8");
assert.equal(zpl, referenceZpl, "generated ZPL must remain byte-identical to the approved reference");
for (const command of ["^DFE:PRODUCT_NAME.ZPL","^DFE:WORKING.ZPL","^PW464","^LL480","^CI33","^TBN","^BEN","^FN1","^FN2","^FN3","^FN4","^FN5","^FN6"])
  assert.ok(referenceZpl.includes(command), "reference ZPL command " + command);

const passport = makeManifest();
assert.equal(passport.format, "label-template");
assert.equal(passport.package_format_version, 1);
assert.equal(passport.project_schema_version, 1);
assert.equal(sha256Hex(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
assert.deepEqual(JSON.parse(JSON.stringify(passport.size)), {
  width_mm: 58, height_mm: 60, dpi: 203, width_dots: 464, height_dots: 480
});
assert.equal(passport.metadata.name, "58x60_standard");
assert.deepEqual(JSON.parse(JSON.stringify(passport.fields.map(field => field.id))), ["FN1","FN2","FN3","FN4","FN5","FN6"]);
assert.equal(passport.editor.objects.length, state.objects.length);
assert.deepEqual(JSON.parse(JSON.stringify(passport.editor.objects.map(object => object.form))), state.objects.map(object => object.form));

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const name = Buffer.from(type, "ascii");
  const size = Buffer.alloc(4); size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([size, name, data, checksum]);
}
function makePng(width, height) {
  const signature = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc(height * (1 + width * 4), 255);
  for (let y = 0; y < height; y++) raw[y * (1 + width * 4)] = 0;
  return Buffer.concat([signature, pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)), pngChunk("IEND", Buffer.alloc(0))]);
}
const pngFixture = new Uint8Array(makePng(464, 480));
assert.equal(Buffer.from(pngFixture).readUInt32BE(16), 464);
assert.equal(Buffer.from(pngFixture).readUInt32BE(20), 480);
const packageData = makePassportBytes(new TextEncoder().encode(zpl), pngFixture);
const finalPassport = packageData.passport;
assert.equal(finalPassport.integrity.algorithm, "sha256");
assert.equal(finalPassport.integrity.zpl, sha256Hex(new TextEncoder().encode(zpl)));
assert.equal(finalPassport.integrity.png, sha256Hex(pngFixture));
const archive = makeTar([
  { name: "58x60_standard.zpl", data: new TextEncoder().encode(zpl) },
  { name: "58x60_standard.png", data: pngFixture },
  { name: "58x60_standard.json", data: packageData.jsonBytes }
]);
const entries = inspectTar(archive);
assert.deepEqual(entries.map(entry => entry.name), [
  "58x60_standard.zpl", "58x60_standard.png", "58x60_standard.json"
]);
assert.equal(JSON.parse(Buffer.from(entries[2].data).toString("utf8")).editor.objects.length, state.objects.length);
assert.deepEqual(Buffer.from(entries[0].data), Buffer.from(new TextEncoder().encode(zpl)));
assert.deepEqual(Buffer.from(entries[1].data), Buffer.from(pngFixture));

const openStart = source.indexOf("function readTarV1(buffer)");
const openEnd = source.indexOf('$("fileInput").onchange', openStart);
assert(openStart >= 0 && openEnd > openStart, "TAR restore helpers must be present");
const openContext = {
  TextDecoder, TextEncoder, Uint8Array, DataView, Map, Set, W: 464, H: 480, structuredClone,
  u8(value) { return new TextEncoder().encode(value); },
  SAMPLE: { name: "Sample", weight: "1.000", composition: "Test", price: "10.00", sum: "10.00", barcode: "123456789012" }
};
const shaStart = source.indexOf("function sha256Bytes");
const shaEnd = source.indexOf("function canvasPreview()", shaStart);
vm.runInNewContext(source.slice(shaStart, shaEnd) +
  "\nthis.shaApi={verifyPassportIntegrity,sha256Hex};", openContext);
vm.runInNewContext(source.slice(openStart, openEnd) +
  "\nthis.openApi={readTarV1,restoreTarProject};", openContext);
const restored = openContext.openApi.restoreTarProject(archive.buffer);
assert.throws(() => openContext.openApi.restoreTarProject(archive.buffer, "wrong-name.tar"), /Имя TAR-архива/);
assert.equal(restored.template.name, "58x60_standard");
assert.equal(restored.width, 464);
assert.equal(restored.height, 480);
assert.equal(restored.objects.length, state.objects.length);
assert.equal(restored.sample.name, state.sample.name);
assert.equal(restored.sample.barcode, state.sample.barcode);
assert.equal(restored.passport.future_top_level, "keep");
assert.equal(restored.passport.metadata.future_metadata, "keep");
assert.equal(restored.passport.editor.future_editor, "keep");
assert.equal(restored.passport.fields[0].future_field, "keep");
assert.equal(JSON.stringify(restored.objects[0].future_object_property), JSON.stringify({ preserve: true }));
const restoredContext = { state: restored, Object };
vm.runInNewContext(source.slice(source.indexOf("function makeManifest()"), source.indexOf("function sha256Bytes")), restoredContext);
const reManifest = restoredContext.makeManifest();
assert.equal(reManifest.future_top_level, "keep");
assert.equal(reManifest.editor.future_editor, "keep");
assert.equal(JSON.stringify(reManifest.editor.objects[0].future_object_property), JSON.stringify({ preserve: true }));
assert.equal(restored.objects.find(object => object.fn === "FN1").form, "PRODUCT_NAME");
assert.equal(restored.objects.find(object => object.fn === "FN6").form, "WORKING");
const newerPassport = JSON.parse(Buffer.from(entries[2].data).toString("utf8"));
newerPassport.project_schema_version = 2;
const newerArchive = makeTar([
  { name: entries[0].name, data: entries[0].data },
  { name: entries[1].name, data: entries[1].data },
  { name: entries[2].name, data: new Uint8Array(Buffer.from(JSON.stringify(newerPassport), "utf8")) }
]);
assert.throws(() => openContext.openApi.restoreTarProject(newerArchive.buffer), /более новой версией схемы/);
const damagedPng = new Uint8Array(entries[1].data);
damagedPng[damagedPng.length - 5] ^= 1;
const damagedArchive = makeTar([
  { name: entries[0].name, data: entries[0].data },
  { name: entries[1].name, data: damagedPng },
  { name: entries[2].name, data: entries[2].data }
]);
assert.throws(() => openContext.openApi.restoreTarProject(damagedArchive.buffer), /SHA-256 не совпадает/);
const damagedJson = new Uint8Array(entries[2].data);
const digestOffset = Buffer.from(damagedJson).indexOf(Buffer.from(finalPassport.integrity.json));
assert(digestOffset >= 0);
damagedJson[digestOffset] = damagedJson[digestOffset] === 48 ? 49 : 48;
const damagedJsonArchive = makeTar([
  { name: entries[0].name, data: entries[0].data },
  { name: entries[1].name, data: entries[1].data },
  { name: entries[2].name, data: damagedJson }
]);
assert.throws(() => openContext.openApi.restoreTarProject(damagedJsonArchive.buffer), /JSON self-digest/);
assert.deepEqual(makeTar([
  { name: "58x60_standard.zpl", data: new TextEncoder().encode(zpl) },
  { name: "58x60_standard.png", data: pngFixture },
  { name: "58x60_standard.json", data: packageData.jsonBytes }
]), archive, "TAR generation must be deterministic");
const inconsistentPassport = JSON.parse(Buffer.from(entries[2].data).toString("utf8"));
inconsistentPassport.size.height_dots = 470;
inconsistentPassport.integrity.json = "0".repeat(64);
let inconsistentJson = JSON.stringify(inconsistentPassport, null, 2);
const inconsistentDigest = sha256Hex(new TextEncoder().encode(inconsistentJson));
inconsistentJson = inconsistentJson.replace('"json": "' + "0".repeat(64) + '"', '"json": "' + inconsistentDigest + '"');
const inconsistentArchive = makeTar([
  { name: entries[0].name, data: entries[0].data },
  { name: entries[1].name, data: entries[1].data },
  { name: entries[2].name, data: new Uint8Array(Buffer.from(inconsistentJson, "utf8")) }
]);
assert.throws(() => openContext.openApi.restoreTarProject(inconsistentArchive.buffer),
  /Размеры в dots не согласуются/);
async function testCanvasPreview() {
  const canvasContext = {
    fillRect() {}, fillText() {},
    measureText(value) { return { width: String(value).length * 8 }; }
  };
  class Reader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then(buffer => { this.result = buffer; this.onload(); })
        .catch(() => this.onerror());
    }
  }
  const canvasDocument = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      return {
        width: 0, height: 0,
        getContext() { return canvasContext; },
        toBlob(callback, type) {
          assert.equal(type, "image/png");
          callback(new Blob([pngFixture], { type }));
        }
      };
    }
  };
  const canvasVm = {
    document: canvasDocument, FileReader: Reader, Blob, Uint8Array, DataView,
    Promise, Error, W: 464, H: 480, state,
    displayText(object) { return object.name; },
    eanBars() { return { bits: "101010", full: "123456789012" }; },
    async encodeMonochromePng() { return pngFixture; }
  };
  const canvasStart = source.indexOf("function canvasPreview()");
  const canvasEnd = source.indexOf("async function exportTemplateTar()", canvasStart);
  assert(canvasStart >= 0 && canvasEnd > canvasStart);
  vm.runInNewContext(source.slice(canvasStart, canvasEnd) +
    "\nthis.canvasApi={canvasPreview};", canvasVm);
  const preview = await canvasVm.canvasApi.canvasPreview();
  const bytes = Buffer.from(preview);
  assert.equal(bytes.readUInt32BE(16), 464);
  assert.equal(bytes.readUInt32BE(20), 480);
}
testCanvasPreview().then(() => {
  console.log("LabelEditor TAR V1 generation, PNG validation and restore checks passed.");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
