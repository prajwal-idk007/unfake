const DEFAULTS = {
  enabled: true,
  mode: "tag",
  theme: "auto",
  showScore: true,
  autoScan: true,
  pausedSites: []
};

const MODE_HINTS = {
  tag: "Adds a subtle corner tag to flagged images.",
  blur: "Blurs flagged images until you click to reveal.",
  block: "Hides flagged images behind a solid cover."
};

const enabledToggle = document.getElementById("enabledToggle");
const scoreToggle = document.getElementById("scoreToggle");
const autoScanToggle = document.getElementById("autoScanToggle");
const controlsEl = document.getElementById("controls");
const statusText = document.getElementById("statusText");
const modeHint = document.getElementById("modeHint");
const siteNameEl = document.getElementById("siteName");
const pauseSiteBtn = document.getElementById("pauseSiteBtn");
const modeButtons = Array.from(document.querySelectorAll(".seg-btn[data-mode]"));
const themeButtons = Array.from(document.querySelectorAll(".theme-btn"));
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

let state = { ...DEFAULTS };
let currentHost = null;
let modelStatus = { status: "idle", progress: null, backend: null, error: null };

function hasStorage() {
  return typeof chrome !== "undefined" && Boolean(chrome.storage?.local);
}

async function loadState() {
  if (!hasStorage()) return { ...DEFAULTS };
  const saved = await chrome.storage.local.get(DEFAULTS);
  return {
    ...DEFAULTS,
    ...saved,
    pausedSites: Array.isArray(saved.pausedSites) ? saved.pausedSites : []
  };
}

async function saveState(patch) {
  state = { ...state, ...patch };
  render();
  if (hasStorage()) {
    await chrome.storage.local.set(patch);
  }
}

async function detectActiveHost() {
  if (typeof chrome === "undefined" || !chrome.tabs?.query) return null;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) return null;
    const url = new URL(tab.url);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function loadModelStatus() {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return modelStatus;
  try {
    const res = await chrome.runtime.sendMessage({ type: "GET_MODEL_STATUS" });
    return res || modelStatus;
  } catch {
    return modelStatus;
  }
}

function formatStatus(isPaused) {
  if (!state.enabled) return "Off";
  if (isPaused) return "Paused on this site";
  if (modelStatus.status === "downloading") {
    return typeof modelStatus.progress === "number"
      ? `Downloading model ${modelStatus.progress}%`
      : "Downloading model...";
  }
  if (modelStatus.status === "loading") return "Loading model...";
  if (modelStatus.status === "error") return "Model unavailable";
  if (modelStatus.status === "ready") return "Ready";
  return "Active";
}

function applyTheme() {
  const dark = state.theme === "dark" || (state.theme === "auto" && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

function render() {
  const isPaused = Boolean(currentHost && state.pausedSites.includes(currentHost));

  applyTheme();
  enabledToggle.checked = state.enabled;
  scoreToggle.checked = state.showScore;
  autoScanToggle.checked = state.autoScan;
  controlsEl.classList.toggle("is-off", !state.enabled || isPaused);

  for (const btn of modeButtons) {
    const active = btn.dataset.mode === state.mode;
    btn.setAttribute("aria-checked", String(active));
    btn.tabIndex = active ? 0 : -1;
  }
  for (const btn of themeButtons) {
    const active = btn.dataset.theme === state.theme;
    btn.setAttribute("aria-checked", String(active));
    btn.tabIndex = active ? 0 : -1;
  }
  modeHint.textContent = MODE_HINTS[state.mode] || MODE_HINTS.tag;
  statusText.textContent = formatStatus(isPaused);

  if (currentHost) {
    siteNameEl.textContent = currentHost;
    siteNameEl.title = currentHost;
    pauseSiteBtn.disabled = false;
    pauseSiteBtn.textContent = isPaused ? "Resume site" : "Pause site";
    pauseSiteBtn.classList.toggle("is-paused", isPaused);
  } else {
    siteNameEl.textContent = "Not available on this tab";
    siteNameEl.title = "";
    pauseSiteBtn.disabled = true;
    pauseSiteBtn.textContent = "Pause site";
    pauseSiteBtn.classList.remove("is-paused");
  }
}

async function warmupIfNeeded() {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;
  try {
    await chrome.runtime.sendMessage({ type: "WARMUP_MODEL" });
  } catch {
    // Ignore if popup closes before warmup returns
  }
}

enabledToggle.addEventListener("change", () => {
  saveState({ enabled: enabledToggle.checked });
  if (enabledToggle.checked && (modelStatus.status === "idle" || modelStatus.status === "error")) {
    warmupIfNeeded();
  }
});

scoreToggle.addEventListener("change", () => {
  saveState({ showScore: scoreToggle.checked });
});

autoScanToggle.addEventListener("change", () => {
  saveState({ autoScan: autoScanToggle.checked });
});

function bindRadioGroup(buttons, key, datasetProp) {
  buttons.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      saveState({ [key]: btn.dataset[datasetProp] });
    });
    btn.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const step = e.key === "ArrowRight" ? 1 : -1;
      const next = buttons[(idx + step + buttons.length) % buttons.length];
      next.focus();
      saveState({ [key]: next.dataset[datasetProp] });
    });
  });
}

bindRadioGroup(modeButtons, "mode", "mode");
bindRadioGroup(themeButtons, "theme", "theme");
darkQuery.addEventListener("change", applyTheme);

pauseSiteBtn.addEventListener("click", () => {
  if (!currentHost) return;
  const set = new Set(state.pausedSites);
  if (set.has(currentHost)) {
    set.delete(currentHost);
  } else {
    set.add(currentHost);
  }
  saveState({ pausedSites: Array.from(set) });
});

if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "session" && changes.modelStatus?.newValue) {
      modelStatus = changes.modelStatus.newValue;
      render();
    }
  });
}

async function init() {
  const [loaded, host, status] = await Promise.all([
    loadState(),
    detectActiveHost(),
    loadModelStatus()
  ]);
  state = loaded;
  currentHost = host;
  modelStatus = status;
  render();
  if (state.enabled && modelStatus.status === "idle") {
    warmupIfNeeded();
  }
}

init();
