/**
 * Writes sample SEIS3 + EIS3 certificates to samples/ for eyeballing.
 *
 *   npm run sample                       # uses a gridded stand-in template
 *   npm run sample -- --seis path.pdf --eis path.pdf   # uses real HMRC templates
 *
 * Then: pdftoppm -png -r 80 -f 1 -l 1 samples/<file>.pdf samples/page
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { generateEis3, generateSeis3 } from "../src/engine";
import { blankTemplate } from "../test/helpers/blank-template";
import { eisInput, seisInput } from "../test/fixtures";

/** A squiggle on a transparent background, standing in for a drawn signature. */
async function fakeSignaturePng(): Promise<Uint8Array> {
  // pdf-lib cannot write PNGs, so build a minimal RGBA PNG by hand.
  const w = 240, h = 64;
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let x = 0; x < w; x++) {
    const y = Math.round(h / 2 + Math.sin(x / 14) * 18);
    for (let dy = -1; dy <= 1; dy++) {
      const row = y + dy;
      if (row < 0 || row >= h) continue;
      const o = row * (w * 4 + 1) + 1 + x * 4;
      raw[o] = 20; raw[o + 1] = 30; raw[o + 2] = 120; raw[o + 3] = 255;
    }
  }
  const { deflateSync, crc32 } = await import("node:zlib");
  const chunk = (type: string, data: Uint8Array) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array()),
  ]);
}

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};

const seisT = arg("--seis") ? readFileSync(arg("--seis")!) : await blankTemplate("SEIS3 STAND-IN");
const eisT = arg("--eis") ? readFileSync(arg("--eis")!) : await blankTemplate("EIS3 STAND-IN");
const signaturePng = await fakeSignaturePng();

mkdirSync("samples", { recursive: true });
for (const out of [
  await generateSeis3(seisT, { ...seisInput, signatory: { ...seisInput.signatory!, signaturePng } }),
  await generateEis3(eisT, { ...eisInput, signatory: { ...eisInput.signatory!, signaturePng } }),
]) {
  writeFileSync(`samples/${out.filename}`, out.pdf);
  console.log(`samples/${out.filename}`);
}
