const latin1 = new TextDecoder("latin1");

const GENERATOR_RULES = [
  { pattern: /trainedalgorithmicmedia|compositewithtrainedalgorithmicmedia/i, label: "C2PA AI metadata" },
  { pattern: /digitalsourcetype\/algorithmicmedia/i, label: "IPTC AI metadata" },
  { pattern: /made with google ai|google generative ai/i, label: "Google AI" },
  { pattern: /comfyui/i, label: "ComfyUI" },
  { pattern: /"class_type"\s*:\s*"(?:KSampler|CheckpointLoaderSimple|CLIPTextEncode)"/, label: "ComfyUI" },
  { pattern: /Steps:\s*\d+.*?(?:Sampler:|CFG scale:)/s, label: "Stable Diffusion" },
  { pattern: /invokeai_metadata|sd-metadata/i, label: "InvokeAI" },
  { pattern: /\bnovelai\b/i, label: "NovelAI" },
  { pattern: /\bmidjourney\b/i, label: "Midjourney" },
  { pattern: /dall[\s·-]?e\b/i, label: "DALL-E" },
  { pattern: /adobe firefly|firefly image/i, label: "Adobe Firefly" },
  { pattern: /stable diffusion|stability ai|dreamstudio/i, label: "Stable Diffusion" },
  { pattern: /black forest labs/i, label: "FLUX" }
];

function readU32BE(bytes, pos) {
  return (
    ((bytes[pos] << 24) >>> 0) +
    (bytes[pos + 1] << 16) +
    (bytes[pos + 2] << 8) +
    bytes[pos + 3]
  );
}

function readU32LE(bytes, pos) {
  return (
    bytes[pos] +
    (bytes[pos + 1] << 8) +
    (bytes[pos + 2] << 16) +
    ((bytes[pos + 3] << 24) >>> 0)
  );
}

function extractPngText(bytes) {
  const parts = [];
  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const len = readU32BE(bytes, pos);
    const type = latin1.decode(bytes.subarray(pos + 4, pos + 8));
    const dataStart = pos + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > bytes.length) break;

    if (type === "tEXt" || type === "iTXt" || type === "eXIf") {
      parts.push(latin1.decode(bytes.subarray(dataStart, dataEnd)));
    }
    if (type === "IEND") break;
    pos = dataEnd + 4;
  }
  return parts.join("\n");
}

function extractJpegText(bytes) {
  const parts = [];
  let pos = 2;
  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) break;
    while (pos < bytes.length && bytes[pos] === 0xff) pos += 1;
    if (pos >= bytes.length) break;

    const marker = bytes[pos];
    pos += 1;
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    if (marker >= 0xd0 && marker <= 0xd8) continue;

    if (pos + 2 > bytes.length) break;
    const len = (bytes[pos] << 8) | bytes[pos + 1];
    if (len < 2 || pos + len > bytes.length) break;

    // APP1..APP15 and COM carry EXIF, XMP, IPTC, and JUMBF/C2PA
    if ((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe) {
      parts.push(latin1.decode(bytes.subarray(pos + 2, pos + len)));
    }
    pos += len;
  }
  return parts.join("\n");
}

function extractWebpText(bytes) {
  const parts = [];
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const tag = latin1.decode(bytes.subarray(pos, pos + 4));
    const size = readU32LE(bytes, pos + 4);
    const dataStart = pos + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > bytes.length) break;

    if (tag === "EXIF" || tag === "XMP " || tag === "C2PA") {
      parts.push(latin1.decode(bytes.subarray(dataStart, dataEnd)));
    }
    pos = dataEnd + (size % 2);
  }
  return parts.join("\n");
}

function extractMetadataText(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) return "";

  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return extractPngText(bytes);
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return extractJpegText(bytes);
  }
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return extractWebpText(bytes);
  }

  return latin1.decode(bytes.subarray(0, Math.min(bytes.length, 131072)));
}

function inspectImageMetadata(buffer) {
  const text = extractMetadataText(buffer);
  if (!text) return null;

  for (const rule of GENERATOR_RULES) {
    if (rule.pattern.test(text)) {
      return { label: rule.label };
    }
  }
  return null;
}

globalThis.inspectImageMetadata = inspectImageMetadata;
