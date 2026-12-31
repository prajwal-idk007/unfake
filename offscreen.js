const MODEL_URL =
  "https://huggingface.co/s-gehring/detectra-openfake/resolve/main/model.onnx";
const MODEL_CACHE = "deslop-model-v1";

ort.env.wasm.wasmPaths = chrome.runtime.getURL("libs/");
// Offscreen pages are not cross-origin isolated for SharedArrayBuffer
ort.env.wasm.numThreads = 1;

let sessionPromise = null;
let activeBackend = null;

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

        await getSession();
        sendResponse({
          verdict: "likely_real",
          score: 0,
          source: "none",
          backend: activeBackend,
          ms: Math.round(performance.now() - start)
        });
      } catch (err) {
        sendResponse({ error: err.message });
      }
    })();
    return true;
  }
});
