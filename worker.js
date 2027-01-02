importScripts("libs/ort.webgpu.min.js", "metadata.js");

const MODEL_URL =
  "https://huggingface.co/s-gehring/detectra-openfake/resolve/main/model.onnx";
const MODEL_CACHE = "deslop-model-v1";
const INPUT_SIZE = 384;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

ort.env.logLevel = "error";
ort.env.wasm.wasmPaths = new URL("libs/", self.location.href).href;
// Multi-threaded SIMD WASM needs SharedArrayBuffer (COOP + COEP in manifest)
ort.env.wasm.numThreads = self.crossOriginIsolated
  ? Math.min(6, Math.max(2, navigator.hardwareConcurrency || 4))
  : 1;

// Chromium on Windows logs a warning whenever powerPreference is passed to requestAdapter
if (navigator.gpu && typeof navigator.gpu.requestAdapter === "function") {
  const platform = (navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  if (platform.includes("win")) {
    const rawRequestAdapter = navigator.gpu.requestAdapter.bind(navigator.gpu);
    navigator.gpu.requestAdapter = (options) => {
      if (options && "powerPreference" in options) {
        const { powerPreference: _ignored, ...rest } = options;
        return Object.keys(rest).length ? rawRequestAdapter(rest) : rawRequestAdapter();
      }
      return rawRequestAdapter(options);
    };
  }
}

let sessionPromise = null;
let activeBackend = null;
let reportProgress = true;
let allowWebGpu = true;
const cropCanvas = new OffscreenCanvas(INPUT_SIZE, INPUT_SIZE);
const cropCtx = cropCanvas.getContext("2d", { willReadFrequently: true });

function canTryWebGpu() {
  if (!allowWebGpu || !navigator.gpu) return false;
  // Linux Chrome disables WebGPU by default and logs an adapter warning on probe
  const platform = (navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  if (platform.includes("linux") && !platform.includes("android")) return false;
  try {
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
      if (/swiftshader|llvmpipe|softpipe|basic render/i.test(renderer)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function reportStatus(status, extra = {}) {
  if (!reportProgress) return;
  self.postMessage({
    type: "MODEL_STATUS",
    status,
    backend: activeBackend,
    ...extra
  });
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

  if (canTryWebGpu()) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        ort.env.webgpu.adapter = adapter;
        const session = await ort.InferenceSession.create(modelBytes, {
          executionProviders: ["webgpu"],
          logSeverityLevel: 3
        });
        activeBackend = "webgpu";
        return session;
      }
    } catch {
      // Fall back to multi-threaded CPU WASM cleanly
    }
  }

  const session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
    logSeverityLevel: 3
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
  if (score >= 0.85) return "likely_ai";
  if (score >= 0.72) return "uncertain";
  return "likely_real";
}

async function runPass(session, bitmap, shortEdge) {
  const data = preprocessCrop(bitmap, shortEdge);
  const pixelTensor = new ort.Tensor("float32", data, [1, 3, INPUT_SIZE, INPUT_SIZE]);
  const videoTensor = new ort.Tensor("bool", [false], [1]);
  let outputs = null;
  try {
    outputs = await session.run({ pixel_values: pixelTensor, video: videoTensor });
    return Number(outputs.logits.data[0]);
  } finally {
    pixelTensor.dispose();
    videoTensor.dispose();
    outputs?.logits?.dispose();
    outputs?.video_logits?.dispose();
  }
}

async function analyzeWithModel(buffer) {
  const session = await getSession();
  const bitmap = await createImageBitmap(new Blob([buffer]));
  try {
    let score = plattScore(await runPass(session, bitmap, 440));
    let multiCrop = false;
    const minDim = Math.min(bitmap.width, bitmap.height);

    // Only run larger crops when the source image actually has detail above 440px
    if (score >= 0.60 && score < 0.85 && minDim >= 480) {
      multiCrop = true;
      score = Math.max(score, plattScore(await runPass(session, bitmap, 576)));
      if (score < 0.85 && minDim >= 680) {
        score = Math.max(score, plattScore(await runPass(session, bitmap, 768)));
      }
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

self.onmessage = async (e) => {
  const { id, type, url, threads, quiet, allowWebGpu: gpuFlag } = e.data || {};
  if (type === "CONFIG") {
    if (typeof quiet === "boolean") reportProgress = !quiet;
    if (typeof gpuFlag === "boolean") allowWebGpu = gpuFlag;
    if (typeof threads === "number" && self.crossOriginIsolated) {
      ort.env.wasm.numThreads = threads;
    }
    return;
  }

  if (type === "WARMUP_MODEL") {
    try {
      await getSession();
      self.postMessage({ id, ok: true, backend: activeBackend });
    } catch (err) {
      self.postMessage({ id, error: err.message });
    }
    return;
  }

  if (type === "ANALYZE_IMAGE") {
    const start = performance.now();
    try {
      const buffer = await fetchImageBuffer(url);
      const meta = inspectImageMetadata(buffer);
      if (meta) {
        self.postMessage({
          id,
          verdict: "likely_ai",
          score: 1,
          source: "metadata",
          detail: meta.label,
          ms: Math.round(performance.now() - start)
        });
        return;
      }

      const result = await analyzeWithModel(buffer);
      self.postMessage({
        id,
        ...result,
        ms: Math.round(performance.now() - start)
      });
    } catch (err) {
      self.postMessage({ id, error: err.message });
    }
  }
};
