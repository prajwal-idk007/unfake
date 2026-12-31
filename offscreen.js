// Keep inference in a dedicated worker so popup.html never stalls on the main thread
const worker = new Worker("worker.js");
const pending = new Map();
let nextId = 1;

worker.onmessage = async (e) => {
  const data = e.data || {};
  if (data.type === "MODEL_STATUS") {
    try {
      await chrome.runtime.sendMessage({ target: "background", ...data });
    } catch {
      // Background worker may be waking up
    }
    return;
  }

  const job = pending.get(data.id);
  if (!job) return;
  pending.delete(data.id);
  job.resolve(data);
};

worker.onerror = (err) => {
  for (const job of pending.values()) {
    job.resolve({ error: err.message || "Worker error" });
  }
  pending.clear();
};

function callWorker(payload) {
  return new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, { resolve });
    worker.postMessage({ id, ...payload });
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
