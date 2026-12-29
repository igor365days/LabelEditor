const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto("file://" + path.resolve("index.html"));
    const result = await page.evaluate(async () => {
      const zpl = new TextEncoder().encode(generateZPL());
      const png = await canvasPreview();
      const packageData = makePassportBytes(zpl, png);
      const tar = makeTar([
        { name: state.template.name + ".zpl", data: zpl },
        { name: state.template.name + ".png", data: png },
        { name: state.template.name + ".json", data: packageData.jsonBytes }
      ]);
      const restored = restoreTarProject(tar.buffer, state.template.name + ".tar");
      if (restored.objects.length !== state.objects.length) throw new Error("Round-trip lost editor objects");
      if (generateZPL() !== new TextDecoder().decode(zpl)) throw new Error("ZPL changed during package creation");
      return {
        tar: Array.from(tar),
        name: state.template.name,
        manifest: packageData.passport,
        zpl: new TextDecoder().decode(zpl)
      };
    });
    assert.equal(result.name, "58x60_standard");
    assert.equal(result.manifest.package_format_version, 1);
    assert.equal(result.manifest.project_schema_version, 1);
    assert.equal(result.manifest.integrity.algorithm, "sha256");
    assert.equal(result.zpl.includes("^DFE:PRODUCT_NAME.ZPL"), true);
    assert.equal(result.zpl.includes("^DFE:WORKING.ZPL"), true);
    const output = path.join("artifacts", result.name + ".tar");
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, Buffer.from(result.tar));
    process.stdout.write("Created and reopened " + output + " (" + result.tar.length + " bytes).\n");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
