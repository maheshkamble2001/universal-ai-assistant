const MAX_OCR_PIXELS = 4_000_000;
const MAX_OCR_DIMENSION = 2800;
const SUPPORTED_OCR_LANGUAGES = new Set([
  "eng",
  "hin",
  "mar",
  "eng+hin",
  "eng+mar",
  "hin+mar",
  "eng+hin+mar",
]);

function getRenderScale(page) {
  const viewport = page.getViewport({ scale: 1 });
  const pixelScale = Math.sqrt(MAX_OCR_PIXELS / (viewport.width * viewport.height));
  const dimensionScale = MAX_OCR_DIMENSION / Math.max(viewport.width, viewport.height);
  return Math.min(1.5, pixelScale, dimensionScale);
}

export async function recognizePdfPages(
  pdf,
  pageNumbers,
  {
    createWorker,
    canvasFactory = () => document.createElement("canvas"),
    onProgress = () => {},
    languages = "eng",
  } = {}
) {
  if (!Array.isArray(pageNumbers) || pageNumbers.length === 0) return new Map();
  if (typeof createWorker !== "function") throw new Error("OCR engine is unavailable.");
  if (!SUPPORTED_OCR_LANGUAGES.has(languages)) {
    throw new Error("OCR language selection is not supported.");
  }

  let worker;
  let activePageNumber = null;
  let activePageIndex = 0;
  const totalPages = pageNumbers.length;
  const results = new Map();

  try {
    worker = await createWorker(languages, 1, {
      workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js",
      corePath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0",
      langPath: "https://tessdata.projectnaptha.com/4.0.0",
      logger: (message) => onProgress({
        stage: "ocr",
        pageNumber: activePageNumber,
        pageIndex: activePageIndex,
        totalPages,
        status: message.status,
        progress: Number.isFinite(message.progress) ? message.progress : 0,
      }),
    });

    for (let index = 0; index < pageNumbers.length; index += 1) {
      activePageNumber = pageNumbers[index];
      activePageIndex = index + 1;
      onProgress({
        stage: "ocr",
        pageNumber: activePageNumber,
        totalPages: pageNumbers.length,
        pageIndex: index + 1,
        progress: 0,
      });

      const page = await pdf.getPage(activePageNumber);
      let canvas;
      try {
        const viewport = page.getViewport({ scale: getRenderScale(page) });
        canvas = canvasFactory();
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Unable to allocate a canvas for PDF OCR.");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvasContext: context, viewport }).promise;
        const recognition = await worker.recognize(canvas);
        results.set(activePageNumber, typeof recognition?.data?.text === "string"
          ? recognition.data.text.replace(/[\t ]+/g, " ").trim()
          : "");
      } finally {
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
        }
        page.cleanup?.();
      }
    }
    return results;
  } catch (error) {
    if (error?.message?.startsWith("Unable to allocate")) throw error;
    throw new Error("OCR failed while processing the scanned PDF page. Check your connection to the OCR engine and retry.");
  } finally {
    if (worker) await worker.terminate();
  }
}
