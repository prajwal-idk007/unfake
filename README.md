<p align="center">
  <img src="icons/icon-128.png" width="76" height="76" alt="Unfake logo" />
</p>

<h1 align="center">Unfake</h1>

<p align="center">
  Chrome extension that spots likely AI-generated images locally on your device.<br />
  Tag, blur, or block them as you browse with zero uploads and zero build tools.
</p>

<p align="center">
  <a href="https://unfake.estricklabs.com">Website</a> &nbsp;|&nbsp;
  <a href="https://unfake.estricklabs.com/privacy">Privacy Policy</a> &nbsp;|&nbsp;
  <a href="https://estricklabs.com">Estrick Labs</a>
</p>

---

## Features

- **Three display modes:** Switch live between **Tag**, **Blur**, and **Block** from the toolbar popup.
- **Adjustable confidence cutoff:** Drag the **Minimum confidence** slider (`50%` to `99%`, default `85%`) to re-filter images on the page immediately without rescanning.
- **Runs completely on-device:** Uses ONNX Runtime Web in dedicated background workers (WebGPU when available, automatic multi-threaded CPU fallback otherwise).
- **Fast local caching:** Previously scanned image URLs stay cached in Chrome so scrolling back up or reloading applies overlays right away.
- **Quiet controls:** Optional confidence meter, **Auto / Light / Dark** appearance, per-site pause, right-click manual checks, and one-click **Not AI** whitelisting.

## Install

Chrome Web Store listing is coming soon. In the meantime, you can load it directly from source in under a minute:

1. Clone this repository and fetch the ONNX Runtime Web files into `libs/`:

```bash
git clone https://github.com/prajwal-idk007/unfake.git
cd unfake
./scripts/fetch-ort.sh
```

2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** in the top right.
4. Click **Load unpacked** and select the `unfake` folder.

On first run, Unfake downloads `model.onnx` (~39 MB) from Hugging Face once and caches it locally inside Chrome.

## How it works

1. **Instant header check (< 1 ms):** Scans PNG, JPEG, and WebP headers for C2PA (`trainedAlgorithmicMedia`), IPTC algorithmic markers, and common generator metadata (`ComfyUI`, `Midjourney`, `DALL-E`, `Stable Diffusion`, `Adobe Firefly`, `FLUX`, `Google AI`).
2. **Local vision model:** When metadata is absent or stripped, runs `s-gehring/detectra-openfake` inside background Web Workers with Platt probability calibration and optional multi-crop confirmation.

## Note on accuracy

Pixel-based detection is probabilistic, not courtroom proof. Heavily edited photographs can occasionally score high and tiny thumbnails can slip through. Treat visual scores as a quick signal and use **Show** or **Not AI** whenever something looks wrong.

## Project layout

Plain HTML, CSS, and vanilla JavaScript with no bundler or build step:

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
