<p align="center">
  <img src="icons/icon-128.png" width="76" height="76" alt="Unfake logo" />
</p>

<h1 align="center">Unfake</h1>

<p align="center">
  Chrome extension that spots likely AI-generated images locally on your device.<br />
  Tag, blur, or block them as you browse with zero uploads and zero build tools.
</p>

<p align="center">
  <a href="https://unfake.estricklabs.com">Live Site</a> &nbsp;|&nbsp;
  <a href="https://unfake.estricklabs.com/privacy">Privacy Policy</a> &nbsp;|&nbsp;
  <a href="https://estricklabs.com">Estrick Labs</a>
</p>

---

## Problem

Image feeds like Pinterest, Google Images, and social timelines are increasingly mixed with AI-generated images, and it is getting harder to tell real photos from synthetic ones at a glance. Most AI image detectors either require manually uploading images to a third-party website, put checks behind a paywall, or send browsing data to an external server.

Unfake runs the check right inside Chrome while you scroll. Nothing leaves your computer, and you decide whether flagged images get a small corner tag, a soft blur, or a full cover.

## Screenshots

<p align="center">
  <img src="screenshots/popup-light.png" width="280" alt="Unfake popup in light mode" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="screenshots/popup-dark.png" width="280" alt="Unfake popup in dark mode" />
</p>

<p align="center">
  <img src="screenshots/modes.png" width="100%" alt="Unfake Tag, Blur, and Block overlay modes" />
</p>

## Features

- **Three display modes:** Switch live between **Tag**, **Blur**, and **Block** from the popup.
- **Adjustable confidence cutoff:** Drag the **Minimum confidence** slider (`50%` to `99%`, default `85%`) to re-filter images on the current page immediately from local cache without rescanning.
- **On-device inference:** Runs ONNX Runtime Web in dedicated background Web Workers (WebGPU when supported, automatic multi-threaded CPU WASM fallback otherwise).
- **Local URL caching:** Remembers scanned image URLs in Chrome storage so scrolling back up or reloading applies overlays right away.
- **Simple controls:** Optional confidence meter, **Auto / Light / Dark** appearance, per-site pause, right-click manual checks, and one-click **Not AI** whitelisting.

## Tech stack

- **Extension:** Chrome Manifest V3 (Service Worker, Offscreen Document, Shadow DOM content script)
- **UI:** Plain HTML, CSS, and vanilla JavaScript (no frameworks, no bundler, no build step)
- **Inference runtime:** [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (`1.31.1`, WebGPU + multi-threaded SIMD WASM via COOP/COEP)
- **Vision model:** [s-gehring/detectra-openfake](https://huggingface.co/s-gehring/detectra-openfake) (`ViT-S/16`, 8-bit quantized ONNX, cached locally via Browser `Cache` API)
- **Metadata pre-check:** Custom vanilla JS PNG/JPEG/WebP binary chunk parser (`metadata.js`)

## Install

Chrome Web Store submission is in progress. You can run it from source right now:

1. Clone this repository and download the ONNX Runtime Web files into `libs/`:

```bash
git clone https://github.com/prajwal-idk007/unfake.git
cd unfake
./scripts/fetch-ort.sh
```

*(On Windows PowerShell without Git Bash, run `bash scripts/fetch-ort.sh` in Git Bash or download the 3 files listed in `scripts/fetch-ort.sh` into `libs/`.)*

2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** in the top right.
4. Click **Load unpacked** and select the `unfake` folder.

On first run, Unfake downloads `model.onnx` (~39 MB) from Hugging Face once and caches it locally in Chrome.

## How it works

1. **Instant header check (< 1 ms):** Scans PNG, JPEG, and WebP file headers for C2PA (`trainedAlgorithmicMedia`), IPTC algorithmic markers, and generator metadata (`ComfyUI`, `Midjourney`, `DALL-E`, `Stable Diffusion`, `Adobe Firefly`, `FLUX`, `Google AI`).
2. **Local vision model:** When metadata is absent or stripped, runs `s-gehring/detectra-openfake` inside background Web Workers using Platt probability calibration and optional multi-crop confirmation on borderline images.

## Note on accuracy

Pixel-based detection is probabilistic, not proof. Heavily edited photographs can occasionally score high and small thumbnails can be missed. Treat visual scores as a hint and use **Show** or **Not AI** whenever something looks wrong.

## Project layout

- `manifest.json` - Manifest V3 config and cross-origin isolation headers
- `popup.html`, `popup.css`, `popup.js` - Toolbar settings UI
- `background.js` - Context menu, persistent URL cache, and scan queue
- `offscreen.html`, `offscreen.js`, `worker.js` - Background ONNX worker pool
- `metadata.js` - Fast PNG/JPEG/WebP generator tag parser
- `content.js`, `content.css` - Viewport scanner and Shadow DOM overlays
- `scripts/fetch-ort.sh` - Downloads pinned `onnxruntime-web` binaries into `libs/`

## License and credits

Released under **CC BY-NC 4.0** (free, non-commercial use only) to match the model weights. See [LICENSE](LICENSE).

- **Model weights:** [s-gehring/detectra-openfake](https://huggingface.co/s-gehring/detectra-openfake) (CC BY-NC 4.0)
- **Datasets and base models:** OpenFake by Complex Data Lab (`arXiv:2509.09495`), Detectra v3 by TensorFold (MIT), Community Forensics by Jeongsoo Park and Andrew Owens (MIT). Improved using Qwen.
- **Runtime:** [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft (MIT)
- **Sample photos in overlay preview:** Bart Lumber (CC0), W.carter (CC BY-SA 4.0), and Florian Fuchs (CC BY 3.0) via Wikimedia Commons
