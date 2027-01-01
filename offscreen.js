// Keep inference in dedicated Web Workers so popup.html never stalls on the main thread
const cores = navigator.hardwareConcurrency || 4;
const desiredWorkers = self.crossOriginIsolated && cores >= 12 ? 2 : 1;
const threadsPerWorker = self.crossOriginIsolated ? Math.min(6, Math.max(2, Math.floor(cores / desiredWorkers))) : 1;

const pool = [];
const pending = new Map();
let nextId = 1;
let primaryReady = false;
let primaryBackend = null;

function spawnWorker(isPrimary, allowWebGpu = true) {
  const worker = new Worker("worker.js");
  const entry = { worker, busy: 0 };

  worker.postMessage({
    type: "CONFIG",
    threads: threadsPerWorker,
    quiet: !isPrimary,
    allowWebGpu
  });

  worker.onmessage = async (e) => {
    const data = e.data || {};
    if (data.type === "MODEL_STATUS") {
      if (data.backend) primaryBackend = data.backend;
      if (data.status === "ready" && !primaryReady) {
        primaryReady = true;
        // Spawn secondary worker only after model.onnx is cached locally
        while (pool.length < desiredWorkers) {
          const extra = spawnWorker(false, primaryBackend === "webgpu");
          extra.worker.postMessage({ id: 0, type: "WARMUP_MODEL" });
        }
      }
      try {
        await chrome.runtime.sendMessage({
          target: "background",
          ...data,
          workers: desiredWorkers
        });
      } catch {
        // Background worker may be waking up
      }
      return;
    }

    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    entry.busy = Math.max(0, entry.busy - 1);
    job.resolve(data);
  };

  worker.onerror = (err) => {
    for (const [id, job] of pending) {
      if (job.entry === entry) {
        pending.delete(id);
        job.resolve({ error: err.message || "Worker error" });
      }
    }
    entry.busy = 0;
  };

  pool.push(entry);
  return entry;
}

spawnWorker(true);

function pickWorker() {
  let best = pool[0];
  for (let i = 1; i < pool.length; i += 1) {
    if (pool[i].busy < best.busy) best = pool[i];
  }
  return best;
}

function callWorker(payload) {
  return new Promise((resolve) => {
    const entry = payload.type === "WARMUP_MODEL" ? pool[0] : pickWorker();
    const id = nextId++;
    entry.busy += 1;
    pending.set(id, { resolve, entry });
    entry.worker.postMessage({ id, ...payload });
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== "offscreen") return;

  if (msg.type === "WARMUP_MODEL" || msg.type === "ANALYZE_IMAGE") {
    (async () => {
      const res = await callWorker({ type: msg.type, url: msg.url });
      sendResponse(res);
    })();
    return true;
  }
});
