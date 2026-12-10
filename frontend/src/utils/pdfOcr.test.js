import test from "node:test";
import assert from "node:assert/strict";
import { recognizePdfPages } from "./pdfOcr.js";

function createPdfPage() {
  return {
    getViewport: ({ scale }) => ({ width: 1000 * scale, height: 1400 * scale }),
    render: () => ({ promise: Promise.resolve() }),
    cleanup() {},
  };
}

test("OCR processes requested pages sequentially and releases worker and canvas", async () => {
  const calls = [];
  const canvases = [];
  let active = 0;
  let maxActive = 0;
  const pdf = { getPage: async (pageNumber) => { calls.push(`page:${pageNumber}`); return createPdfPage(); } };
  const createWorker = async () => ({
    recognize: async (canvas) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      calls.push(`recognize:${canvas.width}x${canvas.height}`);
      await Promise.resolve();
      active -= 1;
      return { data: { text: "  scanned   page  " } };
    },
    terminate: async () => calls.push("terminate"),
  });
  const results = await recognizePdfPages(pdf, [2, 4], {
    createWorker,
    canvasFactory: () => {
      const canvas = {
        width: 0,
        height: 0,
        getContext: () => ({}),
      };
      canvases.push(canvas);
      return canvas;
    },
  });

  assert.equal(results.get(2), "scanned page");
  assert.equal(results.get(4), "scanned page");
  assert.equal(maxActive, 1);
  assert.deepEqual(canvases.map(({ width, height }) => [width, height]), [[0, 0], [0, 0]]);
  assert.equal(calls.at(-1), "terminate");
});

test("OCR reports a safe error and still terminates worker after recognition failure", async () => {
  let terminated = false;
  await assert.rejects(
    recognizePdfPages({ getPage: async () => createPdfPage() }, [1], {
      createWorker: async () => ({
        recognize: async () => { throw new Error("internal worker detail"); },
        terminate: async () => { terminated = true; },
      }),
      canvasFactory: () => ({ width: 0, height: 0, getContext: () => ({}) }),
    }),
    /OCR failed while processing the scanned PDF page/
  );
  assert.equal(terminated, true);
});

test("empty OCR page list does not create a worker", async () => {
  const result = await recognizePdfPages({}, []);
  assert.equal(result.size, 0);
});


test("OCR passes the selected Marathi language to the OCR worker", async () => {
  let selectedLanguages = null;
  const results = await recognizePdfPages(
    { getPage: async () => createPdfPage() },
    [1],
    {
      languages: "mar",
      createWorker: async (languages) => {
        selectedLanguages = languages;
        return {
          recognize: async () => ({ data: { text: "मराठी मजकूर" } }),
          terminate: async () => {},
        };
      },
      canvasFactory: () => ({ width: 0, height: 0, getContext: () => ({}) }),
    }
  );

  assert.equal(selectedLanguages, "mar");
  assert.equal(results.get(1), "मराठी मजकूर");
});

test("OCR rejects unsupported language selections before creating a worker", async () => {
  let workerCreated = false;
  await assert.rejects(
    recognizePdfPages({}, [1], {
      languages: "fra",
      createWorker: async () => {
        workerCreated = true;
        return { recognize: async () => ({ data: { text: "" } }), terminate: async () => {} };
      },
    }),
    /OCR language selection is not supported/
  );
  assert.equal(workerCreated, false);
});
