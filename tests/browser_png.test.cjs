const assert = require("node:assert/strict");
const path = require("node:path");
const zlib = require("node:zlib");
const { chromium } = require("playwright");

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto("file://" + path.resolve("index.html"));
    const values = await page.evaluate(async () => {
      if (typeof canvasPreview !== "function") throw new Error("canvasPreview is not available");
      return Array.from(await canvasPreview());
    });
    const png = Buffer.from(values);
    assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10]);

    let offset = 8, width = 0, height = 0, colorType = 0, bitDepth = 0;
    const idat = [];
    let sawHeader = false, sawEnd = false;
    while (offset < png.length) {
      assert(offset + 12 <= png.length, "truncated PNG chunk");
      const length = png.readUInt32BE(offset);
      const type = png.toString("ascii", offset + 4, offset + 8);
      const dataStart = offset + 8, dataEnd = dataStart + length;
      assert(dataEnd + 4 <= png.length, "PNG chunk exceeds file");
      const expectedCrc = png.readUInt32BE(dataEnd);
      assert.equal(crc32(png.subarray(offset + 4, dataEnd)), expectedCrc, type + " CRC");
      const data = png.subarray(dataStart, dataEnd);
      if (type === "IHDR") {
        assert.equal(sawHeader, false);
        assert.equal(length, 13);
        width = data.readUInt32BE(0); height = data.readUInt32BE(4);
        bitDepth = data[8]; colorType = data[9];
        assert.equal(data[12], 0, "non-interlaced PNG expected");
        sawHeader = true;
      } else if (type === "IDAT") {
        idat.push(data);
      } else if (type === "IEND") {
        assert.equal(length, 0);
        sawEnd = true;
      }
      offset = dataEnd + 4;
      if (sawEnd) break;
    }
    assert.equal(offset, png.length, "no trailing PNG data");
    assert.equal(width, 464);
    assert.equal(height, 480);
    assert.equal(bitDepth, 1, "PNG must be 1-bit");
    assert.equal(colorType, 0, "PNG must be grayscale with no color/alpha channels");
    assert.ok(idat.length > 0, "PNG IDAT data is required");
    assert.equal(sawEnd, true);

    const decoded = zlib.inflateSync(Buffer.concat(idat));
    const rowBytes = Math.ceil(width / 8);
    assert.equal(decoded.length, height * (1 + rowBytes));
    for (let y = 0; y < height; y++) assert.equal(decoded[y * (1 + rowBytes)], 0, "PNG rows must use filter 0");
    process.stdout.write("Browser canvas PNG generation passed: 464x480, valid CRCs and zlib image data.\n");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
