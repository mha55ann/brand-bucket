// Keep OCR models and workers on our own origin. Load them only on Render.
import { mkdirSync, copyFileSync, readdirSync } from "node:fs";
const out = "public/product-reader";
mkdirSync(out, { recursive: true });
function copy(path, name = path.split("/").pop()) {
  copyFileSync("node_modules/" + path, out + "/" + name);
}
copy("tesseract.js/dist/worker.min.js");
for (const file of readdirSync("node_modules/tesseract.js-core")) {
  if (file.endsWith("lstm.wasm.js")) copy("tesseract.js-core/" + file);
}
copy("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz");
copy("pdfjs-dist/legacy/build/pdf.min.mjs");
copy("pdfjs-dist/legacy/build/pdf.worker.min.mjs");
for (const dep of ["pdfjs-dist", "tesseract.js", "tesseract.js-core"])
  copy(
    dep + (dep === "tesseract.js" ? "/LICENSE.md" : "/LICENSE"),
    dep + "-LICENSE.txt",
  );
copy("tesseract.js/dist/worker.min.js.LICENSE.txt");
