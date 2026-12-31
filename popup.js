const DEFAULTS = {
  enabled: true,
  mode: "tag",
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
const modeButtons = Array.from(document.querySelectorAll(".seg-btn"));

let state = { ...DEFAULTS };
let currentHost = null;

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

function render() {
  const isPaused = Boolean(currentHost && state.pausedSites.includes(currentHost));

  enabledToggle.checked = state.enabled;
  scoreToggle.checked = state.showScore;
  autoScanToggle.checked = state.autoScan;
  controlsEl.classList.toggle("is-off", !state.enabled || isPaused);

  for (const btn of modeButtons) {
    btn.setAttribute("aria-checked", String(btn.dataset.mode === state.mode));
  }
  modeHint.textContent = MODE_HINTS[state.mode] || MODE_HINTS.tag;

  if (!state.enabled) {
    statusText.textContent = "Off";
  } else if (isPaused) {
    statusText.textContent = "Paused on this site";
  } else {
    statusText.textContent = "Active";
  }

  if (currentHost) {
    siteNameEl.textContent = currentHost;
    pauseSiteBtn.disabled = false;
    pauseSiteBtn.textContent = isPaused ? "Resume site" : "Pause site";
    pauseSiteBtn.classList.toggle("is-paused", isPaused);
  } else {
    siteNameEl.textContent = "Not available on this tab";
    pauseSiteBtn.disabled = true;
    pauseSiteBtn.textContent = "Pause site";
    pauseSiteBtn.classList.remove("is-paused");
  }
}

enabledToggle.addEventListener("change", () => {
  saveState({ enabled: enabledToggle.checked });
});

scoreToggle.addEventListener("change", () => {
  saveState({ showScore: scoreToggle.checked });
});

autoScanToggle.addEventListener("change", () => {
  saveState({ autoScan: autoScanToggle.checked });
});

for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    saveState({ mode: btn.dataset.mode });
  });
}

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

async function init() {
  const [loaded, host] = await Promise.all([loadState(), detectActiveHost()]);
  state = loaded;
  currentHost = host;
  render();
}

init();
