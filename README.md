# Deslop

A minimal, 100% local Chrome extension (Manifest V3) that spots likely AI-generated images on webpages and lets you **tag**, **blur**, or **block** them — entirely on your own device.

No servers, no accounts, no build step. Plain HTML, CSS, and vanilla JavaScript.

## How It Works

1. **Instant metadata check** — scans image headers for C2PA (`TrainedAlgorithmicMedia`) and common generator tags (`ComfyUI`, `Midjourney`, `DALL-E`, `Stable Diffusion`, `Gemini`) in under a millisecond.
2. **On-device ML fallback** — runs [`s-gehring/detectra-openfake`](https://huggingface.co/s-gehring/detectra-openfake) locally via **ONNX Runtime Web** (WebGPU first, WASM SIMD fallback) with Platt calibration and multi-crop confirmation.
3. **Quiet controls** — flick it on from the toolbar, switch between **Tag**, **Blur**, or **Block**, toggle the confidence meter, or pause per site.

> **Note:** Model scores are probabilistic hints ("Likely AI"), not proof. Always treat visual detection scores as a signal rather than certainty.

## Status

Work in progress — building incrementally in plain JS.

## License & Credits

Non-commercial only — licensed under **CC BY-NC 4.0** (see [LICENSE](LICENSE)).

- Model weights: [`s-gehring/detectra-openfake`](https://huggingface.co/s-gehring/detectra-openfake) (CC BY-NC 4.0)
- Datasets & base models: OpenFake (Complex Data Lab, arXiv:2509.09495), Detectra v3 (TensorFold, MIT), Community Forensics (Jeongsoo Park & Andrew Owens, MIT). *Improved using Qwen.*
- Runtime: ONNX Runtime Web (Microsoft, MIT)
