(() => {
  const DEFAULTS = {
    enabled: true,
    mode: "tag",
    threshold: 85,
    theme: "auto",
    showScore: true,
    autoScan: true,
    pausedSites: []
  };

  const SHADOW_CSS = `
    :host {
      all: initial;
      position: absolute;
      top: 0;
      left: 0;
      width: 0;
      height: 0;
      overflow: visible;
      z-index: 2147483646;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    .box {
      position: absolute;
      pointer-events: none;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .box.mode-tag {
      align-items: flex-start;
      justify-content: flex-end;
      padding: 8px;
    }

    .box.mode-blur {
      pointer-events: auto;
      background: rgba(17, 17, 17, 0.2);
      backdrop-filter: blur(24px);
      -webkit-backdrop-filter: blur(24px);
      padding: 12px;
    }

    .box.mode-block {
      pointer-events: auto;
      background: #f2f2f4;
      border: 1px solid #e4e4e7;
      padding: 14px;
    }

    .pill {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      max-width: 100%;
      padding: 5px 10px;
      border-radius: 999px;
      background: rgba(17, 17, 17, 0.88);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(12px);
      font-size: 12px;
      font-weight: 500;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
      cursor: pointer;
      transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1), opacity 160ms ease;
    }

    .pill:active {
      transform: scale(0.97);
    }

    .pill-muted {
      background: rgba(255, 255, 255, 0.94);
      color: #111111;
      border-color: rgba(17, 17, 17, 0.12);
    }

    .pill-muted .meter-track {
      background: rgba(17, 17, 17, 0.16);
    }

    .pill-muted .meter-fill {
      background: #111111;
    }

    .pill-muted .pill-action {
      background: rgba(17, 17, 17, 0.1);
      color: #111111;
    }

    .pill-muted:focus-visible {
      outline-color: #111111;
    }

    .pill-action {
      appearance: none;
      border: 0;
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
      font: inherit;
      font-size: 11px;
      font-weight: 500;
      padding: 2px 7px;
      border-radius: 999px;
      cursor: pointer;
    }

    .pill-action:hover {
      background: rgba(255, 255, 255, 0.26);
    }

    .meter {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
    }

    .meter-track {
      width: 30px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.24);
      overflow: hidden;
    }

    .meter-fill {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: #ffffff;
    }

    .panel {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      max-width: 210px;
      width: 100%;
      padding: 12px 14px;
      border-radius: 14px;
      background: rgba(17, 17, 17, 0.88);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(14px);
      text-align: center;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
    }

    .mode-block .panel {
      background: transparent;
      color: #111111;
      border: 0;
      backdrop-filter: none;
      box-shadow: none;
      padding: 6px;
    }

    .box.is-compact {
      padding: 6px;
    }

    .box.is-compact .pill {
      padding: 4px 8px;
      font-size: 11px;
      gap: 5px;
    }

    .box.is-compact .panel {
      padding: 8px 10px;
      gap: 5px;
      border-radius: 11px;
    }

    .box.is-compact .panel-title {
      font-size: 12px;
    }

    .box.is-compact .meter-track {
      width: 40px;
    }

    .box.is-compact .btn {
      padding: 4px 8px;
      font-size: 11px;
      border-radius: 7px;
    }

    .panel-title {
      font-size: 13px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }

    .panel-sub {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.78);
      font-variant-numeric: tabular-nums;
    }

    .mode-block .panel-sub {
      color: #5c5c63;
    }

    .panel .meter {
      width: 100%;
      justify-content: center;
    }

    .panel .meter-track {
      width: 72px;
    }

    .mode-block .meter-track {
      background: #dcdce0;
    }

    .mode-block .meter-fill {
      background: #111111;
    }

    .actions {
      display: flex;
      gap: 6px;
      margin-top: 2px;
    }

    .btn {
      appearance: none;
      border: 1px solid transparent;
      border-radius: 9px;
      font: inherit;
      font-size: 12px;
      font-weight: 500;
      padding: 5px 11px;
      cursor: pointer;
      transition: transform 110ms cubic-bezier(0.23, 1, 0.32, 1), opacity 140ms ease;
    }

    .btn:active {
      transform: scale(0.97);
    }

    .btn-primary {
      background: #ffffff;
      color: #111111;
    }

    .btn-ghost {
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
    }

    .mode-block .btn-primary {
      background: #111111;
      color: #ffffff;
    }

    .mode-block .btn-ghost {
      background: #ffffff;
      color: #111111;
      border-color: #dcdce0;
    }

    [data-theme="dark"] .box.mode-blur {
      background: rgba(0, 0, 0, 0.28);
    }

    [data-theme="dark"] .box.mode-block {
      background: #1c1c1e;
      border-color: #2c2c30;
    }

    [data-theme="dark"] .mode-block .panel {
      color: #f5f5f7;
    }

    [data-theme="dark"] .mode-block .panel-sub {
      color: #a0a0a8;
    }

    [data-theme="dark"] .mode-block .meter-track {
      background: #323236;
    }

    [data-theme="dark"] .mode-block .meter-fill {
      background: #f5f5f7;
    }

    [data-theme="dark"] .mode-block .btn-primary {
      background: #f5f5f7;
      color: #111111;
    }

    [data-theme="dark"] .mode-block .btn-ghost {
      background: #2c2c30;
      color: #f5f5f7;
      border-color: #3c3c42;
    }

    [data-theme="dark"] .mode-block .btn:focus-visible {
      outline-color: #f5f5f7;
    }

    [data-theme="dark"] .pill-muted {
      background: rgba(34, 34, 38, 0.92);
      color: #f5f5f7;
      border-color: rgba(255, 255, 255, 0.14);
    }

    [data-theme="dark"] .pill-muted .meter-track {
      background: rgba(255, 255, 255, 0.2);
    }

    [data-theme="dark"] .pill-muted .meter-fill {
      background: #f5f5f7;
    }

    [data-theme="dark"] .pill-muted .pill-action {
      background: rgba(255, 255, 255, 0.14);
      color: #f5f5f7;
    }

    [data-theme="dark"] .pill-muted:focus-visible {
      outline-color: #f5f5f7;
    }

    .toast {
      position: fixed;
      right: 16px;
      bottom: 16px;
      pointer-events: auto;
      padding: 9px 13px;
      border-radius: 12px;
      background: rgba(17, 17, 17, 0.92);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(12px);
      font-size: 12px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.22);
      opacity: 0;
      transform: translateY(6px);
      transition: opacity 180ms ease, transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
    }

    .toast.is-visible {
      opacity: 1;
      transform: translateY(0);
    }

    .btn:focus-visible,
    .pill:focus-visible,
    .pill-action:focus-visible {
      outline: 2px solid #ffffff;
      outline-offset: 2px;
    }

    .mode-block .btn:focus-visible {
      outline-color: #111111;
    }

    @media (prefers-reduced-transparency: reduce) {
      .box.mode-blur {
        background: #f2f2f4;
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }

      [data-theme="dark"] .box.mode-blur {
        background: #1c1c1e;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .pill, .btn, .toast {
        transition: none !important;
      }
    }
  `;

  const host = document.createElement("deslop-layer");
  const shadow = host.attachShadow({ mode: "open" });
  const styleEl = document.createElement("style");
  styleEl.textContent = SHADOW_CSS;
  shadow.appendChild(styleEl);

  const overlaysRoot = document.createElement("div");
  shadow.appendChild(overlaysRoot);

  const toastEl = document.createElement("div");
  toastEl.className = "toast";
  toastEl.setAttribute("role", "status");
  shadow.appendChild(toastEl);

  const MIN_LONG_EDGE = 160;
  const MIN_SHORT_EDGE = 96;
  const MAX_IN_FLIGHT = 2;
  const SKIP_EXT = /\.(?:svg|ico|gif)(?:[?#]|$)/i;

  let settings = { ...DEFAULTS };
  let toastTimer = null;
  let syncScheduled = false;
  let intersectionObserver = null;
  let mutationObserver = null;
  let activeAutoScans = 0;
  let batchCheckTimer = null;
  const records = new Map();
  const scannedUrlByImg = new WeakMap();
  const pageCache = new Map();
  const pendingCacheLookup = new Map();
  const visibleImgs = new Set();
  let observedImgs = new WeakSet();
  const resizeObserver = new ResizeObserver(() => scheduleSync());

  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  function applyTheme() {
    const dark = settings.theme === "dark" || (settings.theme === "auto" && darkQuery.matches);
    overlaysRoot.dataset.theme = dark ? "dark" : "light";
  }

  darkQuery.addEventListener("change", applyTheme);

  function mountHost() {
    if (!host.isConnected && document.documentElement) {
      document.documentElement.appendChild(host);
    }
  }

  function currentHost() {
    return location.hostname.replace(/^www\./, "");
  }

  function isActiveOnPage() {
    return settings.enabled && !settings.pausedSites.includes(currentHost());
  }

  function showToast(text, duration = 2600) {
    mountHost();
    toastEl.textContent = text;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    if (duration > 0) {
      toastTimer = setTimeout(() => {
        toastEl.classList.remove("is-visible");
      }, duration);
    }
  }

  function meetsThreshold(result) {
    if (!result || result.verdict === "whitelisted") return false;
    if (result.source === "metadata") return true;
    const cutoff = Math.min(99, Math.max(50, Number(settings.threshold) || 85)) / 100;
    return typeof result.score === "number" && result.score >= cutoff;
  }

  function labelForResult(result) {
    if (result.source === "metadata") return "AI metadata";
    if (meetsThreshold(result)) return "Likely AI";
    if (typeof result.score === "number" && result.score >= 0.72) return "Possible AI";
    return "Likely real";
  }

  function makeMeter(score) {
    const pct = Math.max(0, Math.min(100, Math.round(score * 100)));
    const wrap = document.createElement("span");
    wrap.className = "meter";

    const track = document.createElement("span");
    track.className = "meter-track";
    const fill = document.createElement("span");
    fill.className = "meter-fill";
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    const text = document.createElement("span");
    text.textContent = `${pct}%`;

    wrap.appendChild(track);
    wrap.appendChild(text);
    return wrap;
  }

  function clearImageEffects(img) {
    img.classList.remove("deslop-blur", "deslop-block");
  }

  function removeRecord(img) {
    const rec = records.get(img);
    if (!rec) return;
    resizeObserver.unobserve(img);
    clearImageEffects(img);
    rec.box.remove();
    records.delete(img);
  }

  async function markNotAi(img, rec) {
    const url = rec.url || img.currentSrc || img.src;
    if (url) {
      pageCache.set(url, { verdict: "whitelisted", score: 0, source: "user" });
    }
    removeRecord(img);
    if (url && typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      try {
        await chrome.runtime.sendMessage({ type: "WHITELIST_URL", url });
      } catch {
        // Ignore if extension context reloaded
      }
    }
  }

  function renderRecord(img, rec) {
    clearImageEffects(img);
    rec.box.textContent = "";
    rec.box.className = "box";

    const flagged = meetsThreshold(rec.result);
    if (!isActiveOnPage() || (!rec.manual && !flagged)) {
      rec.visible = false;
      rec.box.style.display = "none";
      return;
    }

    const mode = flagged && !rec.revealed ? settings.mode : "tag";
    rec.visible = true;
    rec.box.style.display = "flex";
    rec.box.classList.add(`mode-${mode}`);

    const label = labelForResult(rec.result);
    const showMeter = settings.showScore && rec.result.source === "ml";

    if (mode === "tag") {
      const pill = document.createElement("div");
      pill.className = flagged ? "pill" : "pill pill-muted";
      pill.tabIndex = 0;

      const text = document.createElement("span");
      text.textContent = rec.result.detail ? `${label} · ${rec.result.detail}` : label;
      pill.appendChild(text);

      if (showMeter) {
        pill.appendChild(makeMeter(rec.result.score));
      }

      if (flagged && rec.expanded) {
        const notAiBtn = document.createElement("button");
        notAiBtn.type = "button";
        notAiBtn.className = "pill-action";
        notAiBtn.textContent = "Not AI";
        notAiBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          markNotAi(img, rec);
        });
        pill.appendChild(notAiBtn);
      }

      const togglePill = (e) => {
        e.stopPropagation();
        if (!flagged) {
          removeRecord(img);
          return;
        }
        rec.expanded = !rec.expanded;
        renderRecord(img, rec);
      };
      pill.addEventListener("click", togglePill);
      pill.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          togglePill(e);
        }
      });

      rec.box.appendChild(pill);
    } else {
      if (mode === "block") img.classList.add("deslop-block");

      const panel = document.createElement("div");
      panel.className = "panel";

      const title = document.createElement("div");
      title.className = "panel-title";
      title.textContent = label;
      panel.appendChild(title);

      if (rec.result.detail) {
        const sub = document.createElement("div");
        sub.className = "panel-sub";
        sub.textContent = rec.result.detail;
        panel.appendChild(sub);
      } else if (showMeter) {
        panel.appendChild(makeMeter(rec.result.score));
      }

      const actions = document.createElement("div");
      actions.className = "actions";

      const showBtn = document.createElement("button");
      showBtn.type = "button";
      showBtn.className = "btn btn-primary";
      showBtn.textContent = "Show";
      showBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        rec.revealed = true;
        renderRecord(img, rec);
      });

      const notAiBtn = document.createElement("button");
      notAiBtn.type = "button";
      notAiBtn.className = "btn btn-ghost";
      notAiBtn.textContent = "Not AI";
      notAiBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        markNotAi(img, rec);
      });

      actions.appendChild(showBtn);
      actions.appendChild(notAiBtn);
      panel.appendChild(actions);
      rec.box.appendChild(panel);
    }

    positionRecord(img, rec);
  }

  function positionRecord(img, rec) {
    if (!img.isConnected) {
      removeRecord(img);
      return;
    }
    if (!rec.visible) {
      rec.box.style.display = "none";
      return;
    }
    const rect = img.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) {
      rec.box.style.display = "none";
      return;
    }

    rec.box.style.display = "flex";
    rec.box.classList.toggle("is-compact", rect.width < 220 || rect.height < 155);
    rec.box.style.left = `${rect.left + window.scrollX}px`;
    rec.box.style.top = `${rect.top + window.scrollY}px`;
    rec.box.style.width = `${rect.width}px`;
    rec.box.style.height = `${rect.height}px`;
    rec.box.style.borderRadius = getComputedStyle(img).borderRadius;
  }

  function scheduleSync() {
    if (syncScheduled || records.size === 0) return;
    syncScheduled = true;
    requestAnimationFrame(() => {
      syncScheduled = false;
      for (const [img, rec] of records) {
        positionRecord(img, rec);
      }
    });
  }

  function applyResult(img, url, result, manual = false) {
    mountHost();
    let rec = records.get(img);
    if (!rec) {
      const box = document.createElement("div");
      overlaysRoot.appendChild(box);
      rec = { box, url, srcAttr: img.src, result, manual, revealed: false, expanded: false, visible: false };
      records.set(img, rec);
      resizeObserver.observe(img);
    } else {
      rec.url = url;
      rec.srcAttr = img.src;
      rec.result = result;
      rec.manual = rec.manual || manual;
    }
    renderRecord(img, rec);
  }

  function rerenderAll() {
    for (const [img, rec] of records) {
      renderRecord(img, rec);
    }
  }

  function findImageByUrl(url) {
    const imgs = document.querySelectorAll("img");
    for (const img of imgs) {
      if (img.currentSrc === url || img.src === url) {
        return img;
      }
    }
    return null;
  }

  async function runManualCheck(url) {
    showToast("Checking image...", 0);
    try {
      const res = await chrome.runtime.sendMessage({
        type: "SCAN_IMAGE",
        url,
        force: true
      });
      if (!res?.ok || !res.result) {
        showToast("Could not analyze this image");
        return;
      }
      const result = res.result;
      pageCache.set(url, result);
      const img = findImageByUrl(url);
      if (img) {
        applyResult(img, url, result, true);
      }
      const label = labelForResult(result);
      const pct = result.source === "ml" ? ` (${Math.round(result.score * 100)}%)` : "";
      showToast(`${label}${pct}`);
    } catch {
      showToast("Check failed");
    }
  }

  function pickSharpUrl(img) {
    const base = img.currentSrc || img.src;
    if (!img.srcset || img.naturalWidth >= 400) return base;

    let bestUrl = base;
    let bestScore = 0;
    for (const part of img.srcset.split(",")) {
      const tokens = part.trim().split(/\s+/);
      const rawUrl = tokens[0];
      if (!rawUrl) continue;
      let resolved;
      try {
        resolved = new URL(rawUrl, location.href).href;
      } catch {
        continue;
      }
      const desc = tokens[1] || "1x";
      let rank = 0;
      if (desc.endsWith("w")) {
        const w = parseInt(desc, 10);
        if (w >= 400 && w <= 900) rank = w;
      } else if (desc.endsWith("x")) {
        const x = parseFloat(desc);
        if (x >= 2 && x <= 3) rank = x * 250;
      }
      if (rank > bestScore) {
        bestScore = rank;
        bestUrl = resolved;
      }
    }
    return bestUrl;
  }

  function getScannableUrl(img) {
    if (!img.complete) return null;
    const natMax = Math.max(img.naturalWidth, img.naturalHeight);
    const natMin = Math.min(img.naturalWidth, img.naturalHeight);
    if (natMax < MIN_LONG_EDGE || natMin < MIN_SHORT_EDGE) return null;

    const url = pickSharpUrl(img);
    if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
      return null;
    }
    if (SKIP_EXT.test(url)) return null;

    const rect = img.getBoundingClientRect();
    const boxMax = Math.max(rect.width, rect.height);
    const boxMin = Math.min(rect.width, rect.height);
    if (boxMax < MIN_LONG_EDGE || boxMin < MIN_SHORT_EDGE) return null;

    return url;
  }

  function applyCachedIfPresent(img) {
    if (!isActiveOnPage()) return false;
    const url = getScannableUrl(img);
    if (!url) return false;
    const cached = pageCache.get(url);
    if (!cached) return false;

    scannedUrlByImg.set(img, url);
    if (meetsThreshold(cached)) {
      applyResult(img, url, cached, false);
    }
    return true;
  }

  function reapplyPageCache() {
    if (!isActiveOnPage() || pageCache.size === 0) return;
    for (const img of document.querySelectorAll("img")) {
      applyCachedIfPresent(img);
    }
  }

  function queueCacheLookup(img, url) {
    if (!pendingCacheLookup.has(url)) {
      pendingCacheLookup.set(url, new Set());
    }
    pendingCacheLookup.get(url).add(img);
    if (!batchCheckTimer) {
      batchCheckTimer = setTimeout(flushCacheLookup, 25);
    }
  }

  async function flushCacheLookup() {
    batchCheckTimer = null;
    if (pendingCacheLookup.size === 0) return;

    const batch = new Map(pendingCacheLookup);
    pendingCacheLookup.clear();
    const urls = Array.from(batch.keys());

    try {
      const res = await chrome.runtime.sendMessage({ type: "CHECK_CACHE_BATCH", urls });
      if (res?.ok && res.hits) {
        for (const [url, result] of Object.entries(res.hits)) {
          pageCache.set(url, result);
          const imgs = batch.get(url);
          if (!imgs) continue;
          for (const img of imgs) {
            if (!img.isConnected) continue;
            scannedUrlByImg.set(img, url);
            if (isActiveOnPage() && meetsThreshold(result)) {
              applyResult(img, url, result, false);
            }
          }
        }
      }
    } catch {
      // Fall through to normal scan queue if background check fails
    }

    pumpVisibleQueue();
  }

  function pickNextVisibleImage() {
    let best = null;
    let bestDist = Infinity;
    const midY = window.innerHeight / 2;

    for (const img of visibleImgs) {
      if (!img.isConnected) {
        visibleImgs.delete(img);
        continue;
      }
      if (applyCachedIfPresent(img)) continue;
      const url = getScannableUrl(img);
      if (!url || scannedUrlByImg.get(img) === url) continue;
      const rect = img.getBoundingClientRect();
      const dist = Math.abs(rect.top + rect.height / 2 - midY);
      if (dist < bestDist) {
        bestDist = dist;
        best = { img, url };
      }
    }
    return best;
  }

  async function scanOneVisible() {
    const next = pickNextVisibleImage();
    if (!next) return;

    const { img, url } = next;
    scannedUrlByImg.set(img, url);
    activeAutoScans += 1;

    try {
      const res = await chrome.runtime.sendMessage({ type: "SCAN_IMAGE", url });
      if (res?.ok && res.result) {
        pageCache.set(url, res.result);
        if (img.isConnected && pickSharpUrl(img) === url && meetsThreshold(res.result)) {
          applyResult(img, url, res.result, false);
        }
      }
    } catch {
      // Ignore network or context-invalidated errors during background scroll
    } finally {
      activeAutoScans -= 1;
      pumpVisibleQueue();
    }
  }

  function pumpVisibleQueue() {
    if (!isActiveOnPage() || !settings.autoScan) return;
    while (activeAutoScans < MAX_IN_FLIGHT) {
      const before = activeAutoScans;
      scanOneVisible();
      if (activeAutoScans === before) break;
    }
  }

  function observeImage(img) {
    if (!intersectionObserver || observedImgs.has(img)) return;
    observedImgs.add(img);
    // Apply immediately on DOM insertion when a virtualized feed recycles an already-seen image
    if (!applyCachedIfPresent(img)) {
      img.addEventListener("load", () => {
        if (!applyCachedIfPresent(img) && visibleImgs.has(img)) {
          const url = getScannableUrl(img);
          if (url && scannedUrlByImg.get(img) !== url) queueCacheLookup(img, url);
        }
      }, { once: true });
    }
    intersectionObserver.observe(img);
  }

  function scanTree(root) {
    if (!root) return;
    if (root.nodeType === 1 && root.tagName === "IMG") {
      observeImage(root);
      return;
    }
    if (typeof root.querySelectorAll === "function") {
      for (const img of root.querySelectorAll("img")) {
        observeImage(img);
      }
    }
  }

  function stopAutoScan() {
    if (intersectionObserver) {
      intersectionObserver.disconnect();
      intersectionObserver = null;
    }
    if (mutationObserver) {
      mutationObserver.disconnect();
      mutationObserver = null;
    }
    clearTimeout(batchCheckTimer);
    batchCheckTimer = null;
    pendingCacheLookup.clear();
    visibleImgs.clear();
    observedImgs = new WeakSet();
  }

  function startAutoScan() {
    if (intersectionObserver) return;
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        let needsBatch = false;
        for (const entry of entries) {
          const img = entry.target;
          if (!entry.isIntersecting) {
            visibleImgs.delete(img);
            continue;
          }
          visibleImgs.add(img);
          if (applyCachedIfPresent(img)) continue;
          const url = getScannableUrl(img);
          if (url && scannedUrlByImg.get(img) !== url) {
            queueCacheLookup(img, url);
            needsBatch = true;
          }
        }
        if (!needsBatch) pumpVisibleQueue();
      },
      { rootMargin: "140px 0px", threshold: 0.05 }
    );

    scanTree(document.body || document.documentElement);

    mutationObserver = new MutationObserver((mutations) => {
      let removed = false;
      for (const m of mutations) {
        if (m.type === "attributes" && m.target?.tagName === "IMG") {
          const img = m.target;
          const rec = records.get(img);
          // currentSrc lags behind src until the new image finishes loading
          if (rec && (m.attributeName === "srcset" || rec.srcAttr !== img.src)) {
            removeRecord(img);
          }
          if (img.complete && img.currentSrc === img.src && img.naturalWidth > 0) {
            if (!applyCachedIfPresent(img)) pumpVisibleQueue();
          } else {
            img.addEventListener("load", () => {
              if (!applyCachedIfPresent(img)) pumpVisibleQueue();
            }, { once: true });
          }
          continue;
        }
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) scanTree(node);
        }
        if (m.removedNodes.length > 0) removed = true;
      }
      if (removed) scheduleSync();
    });

    mutationObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "srcset"]
    });
  }

  function syncScannerState() {
    if (isActiveOnPage() && settings.autoScan) {
      startAutoScan();
    } else {
      stopAutoScan();
    }
  }

  window.addEventListener("resize", scheduleSync, { passive: true });
  window.addEventListener("scroll", scheduleSync, { passive: true, capture: true });

  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.type === "MANUAL_CHECK" && msg.url) {
        runManualCheck(msg.url);
      }
    });
  }

  if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      let changed = false;
      for (const key of Object.keys(DEFAULTS)) {
        if (changes[key]) {
          settings[key] = changes[key].newValue;
          changed = true;
        }
      }
      if (changed) {
        if (!Array.isArray(settings.pausedSites)) settings.pausedSites = [];
        applyTheme();
        rerenderAll();
        reapplyPageCache();
        syncScannerState();
      }
    });
  }

  async function init() {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const saved = await chrome.storage.local.get(DEFAULTS);
      settings = {
        ...DEFAULTS,
        ...saved,
        pausedSites: Array.isArray(saved.pausedSites) ? saved.pausedSites : []
      };
    }
    applyTheme();
    syncScannerState();
  }

  init();
})();
