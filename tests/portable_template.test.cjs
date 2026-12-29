const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

function readTar(buffer) {
  const files = new Map();
  let offset = 0;
  while (offset + 512 <= buffer.length) {
    const h = buffer.subarray(offset, offset + 512);
    if (h.every(v => v === 0)) break;
    const name = h.subarray(0, 100).toString("utf8").replace(/\0.*$/, "");
    const sizeText = h.subarray(124, 136).toString("ascii").replace(/\0.*$/, "").trim();
    const size = parseInt(sizeText || "0", 8);
    const checksum = parseInt(h.subarray(148, 156).toString("ascii").replace(/\0.*$/, "").trim(), 8);
    let actual = 0;
    for (let i = 0; i < 512; i++) actual += i >= 148 && i < 156 ? 32 : h[i];
    assert.equal(actual, checksum, "TAR header checksum");
    assert(!name.includes("/"), "archive members must be in root");
    assert(!files.has(name), "archive member must be unique");
    files.set(name, buffer.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto("file://" + path.resolve("index.html"));
    const result = await page.evaluate(async () => {
      const manifest = makeManifest();
      const png = await canvasPreview();
      const zpl = generateZPL();
      const tar = makeTar([
        { name: manifest.name + ".zpl", data: new TextEncoder().encode(zpl) },
        { name: manifest.name + ".png", data: png },
        { name: manifest.name + ".json", data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) }
      ]);
      return { tar: Array.from(tar), zpl, manifest };
    });

    const referenceZpl = fs.readFileSync("58x60_V1_initial.ZPL", "utf8");
    assert.equal(result.zpl, referenceZpl, "generated ZPL must match the accepted V1 reference exactly");
    assert.equal(result.manifest.format, "label-template");
    assert.equal(result.manifest.version, 1);
    assert.equal(result.manifest.schema_version, 1);
    assert.deepEqual(
      [result.manifest.size.width_mm, result.manifest.size.height_mm, result.manifest.size.dpi,
       result.manifest.size.width_dots, result.manifest.size.height_dots],
      [58, 60, 203, 464, 480]
    );
    assert.equal(result.manifest.editor.objects.length, 8);
    assert.deepEqual(result.manifest.editor.objects.map(x => x.id), ["fn1","fn3","fn2","fn4","fn5","fn6","lh","lv"]);

    const files = readTar(Buffer.from(result.tar));
    assert.deepEqual([...files.keys()].sort(), [
      "58x60_standard.json", "58x60_standard.png", "58x60_standard.zpl"
    ]);
    assert.equal(files.get("58x60_standard.zpl").toString("utf8"), referenceZpl);
    const imported = await page.evaluate(async bytes => {
      await importTemplateTar(Uint8Array.from(bytes).buffer);
      return { manifest: makeManifest(), zpl: generateZPL() };
    }, result.tar);
    assert.deepEqual(imported.manifest.editor.objects, result.manifest.editor.objects);
    assert.equal(imported.zpl, referenceZpl);
    process.stdout.write("Portable template V1 passed: exact reference ZPL, three-member TAR, full layout JSON, TAR import and re-export state.\n");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
