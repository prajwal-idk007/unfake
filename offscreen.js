const MODEL_URL =
  "https://huggingface.co/s-gehring/detectra-openfake/resolve/main/model.onnx";
const MODEL_CACHE = "deslop-model-v1";
const INPUT_SIZE = 384;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

ort.env.wasm.wasmPaths = chrome.runtime.getURL("libs/");
// Offscreen pages are not cross-origin isolated for SharedArrayBuffer
ort.env.wasm.numThreads = 1;

let sessionPromise = null;
let activeBackend = null;
const cropCanvas = new OffscreenCanvas(INPUT_SIZE, INPUT_SIZE);
const cropCtx = cropCanvas.getContext("2d", { willReadFrequently: true });

async function reportStatus(status, extra = {}) {
  try {
    await chrome.runtime.sendMessage({
      target: "background",
      type: "MODEL_STATUS",
      status,
      backend: activeBackend,
      ...extra
    });
  } catch {
    // Background worker may be waking up
  }
}

async function fetchModelBytes() {
  const cache = await caches.open(MODEL_CACHE);
  const cached = await cache.match(MODEL_URL);
  if (cached) {
    return await cached.arrayBuffer();
  }

  reportStatus("downloading", { progress: 0 });
  const res = await fetch(MODEL_URL);
  if (!res.ok) {
    throw new Error(`Model download failed (${res.status})`);
  }

  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body || !total) {
    await cache.put(MODEL_URL, res.clone());
    return await res.arrayBuffer();
  }

  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  let lastPct = -1;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;

    const pct = Math.min(99, Math.floor((received / total) * 100));
    if (pct >= lastPct + 5) {
      lastPct = pct;
      reportStatus("downloading", { progress: pct });
    }
  }

  const merged = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  await cache.put(
    MODEL_URL,
    new Response(merged.buffer, {
      headers: { "content-type": "application/octet-stream" }
    })
  );

  return merged.buffer;
}

async function createSession(modelBytes) {
  reportStatus("loading");

  if (navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        const session = await ort.InferenceSession.create(modelBytes, {
          executionProviders: ["webgpu"]
        });
        activeBackend = "webgpu";
        return session;
      }
    } catch {
      // Fall back to WASM when WebGPU session init fails on a device
    }
  }

  const session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"]
  });
  activeBackend = "wasm";
  return session;
}

async function getSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      try {
        const bytes = await fetchModelBytes();
        const session = await createSession(bytes);
        reportStatus("ready");
        return session;
      } catch (err) {
        sessionPromise = null;
        reportStatus("error", { error: err.message });
        throw err;
      }
    })();
  }
  return sessionPromise;
}

async function fetchImageBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Image fetch failed (${res.status})`);
  }
  return await res.arrayBuffer();
}

function preprocessCrop(bitmap, shortEdge) {
  const scale = shortEdge / Math.min(bitmap.width, bitmap.height);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const dx = Math.round((INPUT_SIZE - w) / 2);
  const dy = Math.round((INPUT_SIZE - h) / 2);

  cropCtx.fillStyle = "#ffffff";
  cropCtx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = "high";
  cropCtx.drawImage(bitmap, dx, dy, w, h);

  const rgba = cropCtx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;
  const plane = INPUT_SIZE * INPUT_SIZE;
  const tensor = new Float32Array(3 * plane);

  for (let i = 0; i < plane; i += 1) {
    const p = i * 4;
    tensor[i] = (rgba[p] / 255 - MEAN[0]) / STD[0];
    tensor[plane + i] = (rgba[p + 1] / 255 - MEAN[1]) / STD[1];
    tensor[plane * 2 + i] = (rgba[p + 2] / 255 - MEAN[2]) / STD[2];
  }
  return tensor;
}

// Official Platt scaling constants from s-gehring/detectra-openfake
function plattScore(logit) {
  return 1 / (1 + Math.exp(-(0.552 * logit + 0.1933)));
}

function classifyScore(score) {
  if (score >= 0.95) return "likely_ai";
  if (score >= 0.70) return "uncertain";
  return "likely_real";
}

async function runPass(session, bitmap, shortEdge) {
  const data = preprocessCrop(bitmap, shortEdge);
  const feeds = {
    pixel_values: new ort.Tensor("float32", data, [1, 3, INPUT_SIZE, INPUT_SIZE]),
    video: new ort.Tensor("bool", [false], [1])
  };
  const outputs = await session.run(feeds);
  return Number(outputs.logits.data[0]);
}

async function analyzeWithModel(buffer) {
  const session = await getSession();
  const bitmap = await createImageBitmap(new Blob([buffer]));
  try {
    let score = plattScore(await runPass(session, bitmap, 440));
    let multiCrop = false;

    if (score >= 0.50 && score < 0.95) {
      multiCrop = true;
      const s576 = plattScore(await runPass(session, bitmap, 576));
      const s768 = plattScore(await runPass(session, bitmap, 768));
      score = Math.max(score, s576, s768);
    }

    return {
      verdict: classifyScore(score),
      score: Number(score.toFixed(4)),
      source: "ml",
      backend: activeBackend,
      multiCrop
    };
  } finally {
    bitmap.close();
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== "offscreen") return;

  if (msg.type === "WARMUP_MODEL") {
    (async () => {
      try {
        await getSession();
        sendResponse({ ok: true, backend: activeBackend });
      } catch (err) {
        sendResponse({ error: err.message });
      }
    })();
    return true;
  }

  if (msg.type === "ANALYZE_IMAGE") {
    (async () => {
      const start = performance.now();
      try {
        const buffer = await fetchImageBuffer(msg.url);
        const meta = inspectImageMetadata(buffer);
        if (meta) {
          sendResponse({
            verdict: "likely_ai",
            score: 1,
            source: "metadata",
            detail: meta.label,
            ms: Math.round(performance.now() - start)
          });
          return;
        }

        const result = await analyzeWithModel(buffer);
        sendResponse({
          ...result,
          ms: Math.round(performance.now() - start)
        });
      } catch (err) {
        sendResponse({ error: err.message });
      }
    })();
    return true;
  }
});
