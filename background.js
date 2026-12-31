const DEFAULTS = {
  enabled: true,
  mode: "tag",
  showScore: true,
  autoScan: true,
  pausedSites: [],
  whitelist: []
};

const MENU_ID = "deslop-check-image";
const CACHE_KEY = "urlCacheV2";
const MODEL_KEY = "modelStatus";
const MAX_CACHE_ENTRIES = 500;

let creatingOffscreen = null;
const pendingByUrl = new Map();
const scanQueue = [];
let activeJobs = 0;
let concurrency = 1;

chrome.runtime.onInstalled.addListener(async () => {
  const saved = await chrome.storage.local.get(null);
  const missing = {};
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (saved[key] === undefined) missing[key] = value;
  }
  if (Object.keys(missing).length > 0) {
    await chrome.storage.local.set(missing);
  }

  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Check if AI with Deslop",
    contexts: ["image"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.srcUrl || !tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, {
      type: "MANUAL_CHECK",
      url: info.srcUrl
    });
  } catch {
    // Tab may not have content script injected (e.g. chrome:// or restricted page)
  }
});

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });
  if (contexts.length > 0) return;

  if (!creatingOffscreen) {
    creatingOffscreen = (async () => {
      try {
        await chrome.offscreen.createDocument({
          url: "offscreen.html",
          reasons: ["WORKERS"],
          justification: "Run local ONNX image detection with WebGPU/WASM."
        });
      } finally {
        creatingOffscreen = null;
      }
    })();
  }
  await creatingOffscreen;
}

async function getCachedResult(url) {
  const data = await chrome.storage.session.get(CACHE_KEY);
  const cache = data[CACHE_KEY] || {};
  return cache[url] || null;
}

async function setCachedResult(url, result) {
  const data = await chrome.storage.session.get(CACHE_KEY);
  const cache = data[CACHE_KEY] || {};
  cache[url] = result;

  const keys = Object.keys(cache);
  if (keys.length > MAX_CACHE_ENTRIES) {
    delete cache[keys[0]];
  }
  await chrome.storage.session.set({ [CACHE_KEY]: cache });
}

async function isWhitelisted(url) {
  const { whitelist = [] } = await chrome.storage.local.get("whitelist");
  return whitelist.includes(url);
}

async function addWhitelist(url) {
  const { whitelist = [] } = await chrome.storage.local.get("whitelist");
  if (!whitelist.includes(url)) {
    whitelist.push(url);
    await chrome.storage.local.set({ whitelist });
  }
}

function enqueueJob(task) {
  return new Promise((resolve, reject) => {
    scanQueue.push({ task, resolve, reject });
    drainQueue();
  });
}

async function runJob(job) {
  try {
    job.resolve(await job.task());
  } catch (err) {
    job.reject(err);
  } finally {
    activeJobs -= 1;
    drainQueue();
  }
}

function drainQueue() {
  while (activeJobs < concurrency && scanQueue.length > 0) {
    activeJobs += 1;
    runJob(scanQueue.shift());
  }
}

async function sendToOffscreen(payload) {
  await ensureOffscreen();
  try {
    return await chrome.runtime.sendMessage({ target: "offscreen", ...payload });
  } catch {
    // Offscreen page may have been closed right before sendMessage
    await ensureOffscreen();
    return await chrome.runtime.sendMessage({ target: "offscreen", ...payload });
  }
}

async function scanImage(url, force = false) {
  if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
    throw new Error("Unsupported image URL");
  }

  if (!force && (await isWhitelisted(url))) {
    return { verdict: "whitelisted", score: 0, source: "user" };
  }

  if (!force) {
    const cached = await getCachedResult(url);
    if (cached) return cached;
  }

  if (pendingByUrl.has(url)) {
    return pendingByUrl.get(url);
  }

  const promise = (async () => {
    try {
      return await enqueueJob(async () => {
        const res = await sendToOffscreen({ type: "ANALYZE_IMAGE", url });
        if (!res || res.error) {
          throw new Error(res?.error || "Offscreen analysis failed");
        }
        if (res.backend === "webgpu") concurrency = 2;
        await setCachedResult(url, res);
        return res;
      });
    } finally {
      pendingByUrl.delete(url);
    }
  })();

  pendingByUrl.set(url, promise);
  return promise;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || (msg.target && msg.target !== "background")) return;

  if (msg.type === "SCAN_IMAGE") {
    (async () => {
      try {
        const result = await scanImage(msg.url, Boolean(msg.force));
        sendResponse({ ok: true, result });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }

  if (msg.type === "WHITELIST_URL") {
    (async () => {
      await addWhitelist(msg.url);
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === "MODEL_STATUS") {
    (async () => {
      if (msg.backend === "webgpu") concurrency = 2;
      await chrome.storage.session.set({
        [MODEL_KEY]: {
          status: msg.status,
          progress: typeof msg.progress === "number" ? msg.progress : null,
          backend: msg.backend || null,
          error: msg.error || null
        }
      });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (msg.type === "GET_MODEL_STATUS") {
    (async () => {
      const data = await chrome.storage.session.get(MODEL_KEY);
      sendResponse(
        data[MODEL_KEY] || { status: "idle", progress: null, backend: null, error: null }
      );
    })();
    return true;
  }

  if (msg.type === "WARMUP_MODEL") {
    (async () => {
      try {
        const res = await sendToOffscreen({ type: "WARMUP_MODEL" });
        sendResponse({ ok: !res?.error, ...res });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    })();
    return true;
  }
});
