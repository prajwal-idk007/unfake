const DEFAULTS = {
  enabled: true,
  mode: "tag",
  threshold: 85,
  theme: "auto",
  showScore: true,
  autoScan: true,
  pausedSites: [],
  whitelist: []
};

const MENU_ID = "deslop-check-image";
const CACHE_KEY = "urlCacheV3";
const MODEL_KEY = "modelStatus";
const MAX_CACHE_ENTRIES = 3000;

let creatingOffscreen = null;
const pendingByUrl = new Map();
const scanQueue = [];
let activeJobs = 0;
let concurrency = 2;

let cacheMap = null;
let whitelistSet = null;
let flushTimer = null;
let dirtyCount = 0;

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

async function ensureStoresLoaded() {
  if (cacheMap && whitelistSet) return;
  const data = await chrome.storage.local.get([CACHE_KEY, "whitelist"]);
  const rawCache = data[CACHE_KEY] || {};
  cacheMap = new Map(Object.entries(rawCache));
  whitelistSet = new Set(Array.isArray(data.whitelist) ? data.whitelist : []);
}

async function flushCache() {
  flushTimer = null;
  dirtyCount = 0;
  if (!cacheMap) return;
  await chrome.storage.local.set({ [CACHE_KEY]: Object.fromEntries(cacheMap) });
}

function scheduleFlush() {
  dirtyCount += 1;
  if (dirtyCount >= 15) {
    clearTimeout(flushTimer);
    flushCache();
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => flushCache(), 1200);
  }
}

async function getCachedResult(url) {
  await ensureStoresLoaded();
  if (whitelistSet.has(url)) {
    return { verdict: "whitelisted", score: 0, source: "user" };
  }
  return cacheMap.get(url) || null;
}

async function setCachedResult(url, result) {
  await ensureStoresLoaded();
  const entry = {
    verdict: result.verdict,
    score: result.score,
    source: result.source
  };
  if (result.detail) entry.detail = result.detail;

  cacheMap.delete(url);
  cacheMap.set(url, entry);
  while (cacheMap.size > MAX_CACHE_ENTRIES) {
    const oldest = cacheMap.keys().next().value;
    cacheMap.delete(oldest);
  }
  scheduleFlush();
}

async function addWhitelist(url) {
  await ensureStoresLoaded();
  whitelistSet.add(url);
  cacheMap.delete(url);
  await chrome.storage.local.set({
    whitelist: Array.from(whitelistSet),
    [CACHE_KEY]: Object.fromEntries(cacheMap)
  });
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

  if (msg.type === "CHECK_CACHE_BATCH") {
    (async () => {
      await ensureStoresLoaded();
      const hits = {};
      if (Array.isArray(msg.urls)) {
        for (const url of msg.urls) {
          if (whitelistSet.has(url)) {
            hits[url] = { verdict: "whitelisted", score: 0, source: "user" };
          } else if (cacheMap.has(url)) {
            hits[url] = cacheMap.get(url);
          }
        }
      }
      sendResponse({ ok: true, hits });
    })();
    return true;
  }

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
      if (msg.backend === "webgpu" || msg.workers >= 2) {
        concurrency = Math.max(2, msg.workers || 2);
      } else if (msg.workers === 1) {
        concurrency = 1;
      }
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
