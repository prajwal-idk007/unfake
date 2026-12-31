# deslop

Chrome extension that flags likely AI-generated images locally in your browser. Everything runs on your machine using ONNX Runtime Web (WebGPU if available, otherwise WASM) and plain HTML/CSS/JS with no build step.

## Setup

1. Clone this repo and download the ONNX Runtime Web files into `libs/`:

```bash
git clone https://github.com/prajwal-idk007/deslop.git
cd deslop
./scripts/fetch-ort.sh
```

2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** in the top right.
4. Click **Load unpacked** and select this folder.

On first run, the extension downloads `model.onnx` (~39 MB) from Hugging Face and caches it locally in Chrome.

## What it does

- Checks image metadata first for C2PA (`trainedAlgorithmicMedia`) and common generator tags (ComfyUI, Midjourney, DALL-E, Stable Diffusion, Firefly, Google AI).
- Falls back to running `s-gehring/detectra-openfake` locally on visible images larger than 160x160px.
- Lets you switch between Tag, Blur, and Block modes from the popup, toggle the confidence meter, pause specific sites, or right-click any image to check it manually.
- Clicking **Not AI** on a flagged image clears the overlay and whitelists that URL locally.

Keep in mind that pixel-based detection is only a guess, not proof. Treat scores as a rough signal.

## License and credits

Released under CC BY-NC 4.0 (non-commercial use only) to match the model weights. See [LICENSE](LICENSE).

- Model weights: [s-gehring/detectra-openfake](https://huggingface.co/s-gehring/detectra-openfake) (CC BY-NC 4.0)
- Datasets and base models: OpenFake by Complex Data Lab (`arXiv:2509.09495`), Detectra v3 by TensorFold (MIT), Community Forensics by Jeongsoo Park and Andrew Owens (MIT). Improved using Qwen.
- Runtime: [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) by Microsoft (MIT)
