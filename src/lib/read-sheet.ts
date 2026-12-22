import type { Worker } from "tesseract.js";

export async function readSheet(file: File, progress: (label: string) => void) {
  const root = location.origin + "/product-reader";
  let worker: Worker | undefined;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false })!;
  async function recognize() {
    if (!worker) {
      progress("Loading English text reader…");
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker("eng", 1, {
        workerPath: root + "/worker.min.js",
        workerBlobURL: false,
        corePath: root,
        langPath: root,
        logger: (m) => {
          if (m.status === "recognizing text")
            progress("Reading text " + Math.round(m.progress * 100) + "%");
        },
      });
    }
    return (await worker.recognize(canvas)).data.text;
  }
  try {
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      const url = root + "/pdf.min.mjs";
      const pdf: typeof import("pdfjs-dist") = await import(
        /* webpackIgnore: true */ url
      );
      pdf.GlobalWorkerOptions.workerSrc = root + "/pdf.worker.min.mjs";
      const task = pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
        useSystemFonts: true,
      });
      try {
        const doc = await task.promise;
        if (doc.numPages > 5)
          throw Error("Choose a PDF of up to five pages for one product.");
        const pages: string[] = [];
        for (let n = 1; n <= doc.numPages; n++) {
          progress("Reading page " + n + " of " + doc.numPages);
          const page = await doc.getPage(n);
          const content = await page.getTextContent();
          let text = "";
          for (const item of content.items)
            if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
          if (text.trim().length < 20) {
            const view = page.getViewport({ scale: 1 });
            const viewport = page.getViewport({
              scale: Math.min(3, 2400 / Math.max(view.width, view.height)),
            });
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            await page.render({ canvas, canvasContext: context, viewport })
              .promise;
            text = await recognize();
          }
          pages.push(text);
          page.cleanup();
        }
        return pages.join("\n");
      } finally {
        await task.destroy();
      }
    }
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(2, 2400 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
      bitmap.close();
    }
    return await recognize();
  } finally {
    await worker?.terminate();
    canvas.width = canvas.height = 0;
  }
}
