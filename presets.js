// Estilos e modelos do gerador. Os textos dos estilos ficam em inglês porque
// os modelos do AI Horde entendem melhor; o rótulo visível é traduzido.
const Styles = {
  none: { label: "Sem estilo", prompt: "", negative: "" },
  pixel: {
    label: "Pixel art",
    prompt: "pixel art, 16-bit, crisp pixels, limited palette, game asset",
    negative: "blurry, smooth gradients, photo, 3d render",
  },
  retro: {
    label: "Retrô 8 bits",
    prompt: "8-bit pixel art, NES style, chunky pixels, very limited palette",
    negative: "blurry, gradients, photo, high detail",
  },
  isometric: {
    label: "Isométrico",
    prompt: "isometric pixel art diorama, clean edges, cozy game scene",
    negative: "blurry, photo, perspective distortion",
  },
  anime: {
    label: "Anime",
    prompt: "anime illustration, cel shading, vibrant colors, detailed",
    negative: "photo, realistic, 3d, lowres",
  },
  cartoon: {
    label: "Desenho animado",
    prompt: "cartoon illustration, bold outlines, flat colors, playful",
    negative: "photo, realistic, gritty",
  },
  watercolor: {
    label: "Aquarela",
    prompt: "watercolor painting, soft washes, paper texture, delicate",
    negative: "photo, 3d render, harsh lines",
  },
  oil: {
    label: "Pintura a óleo",
    prompt: "oil painting, visible brush strokes, rich colors, classical",
    negative: "photo, 3d render, flat",
  },
  fantasy: {
    label: "Fantasia",
    prompt: "fantasy concept art, epic, dramatic lighting, highly detailed",
    negative: "lowres, flat, dull",
  },
  cyberpunk: {
    label: "Cyberpunk",
    prompt: "cyberpunk, neon lights, rainy night, futuristic city glow",
    negative: "daylight, pastoral, dull colors",
  },
  photo: {
    label: "Fotografia",
    prompt: "professional photograph, 35mm, natural lighting, sharp focus",
    negative: "drawing, painting, cartoon, illustration",
  },
  render3d: {
    label: "Render 3D",
    prompt: "3d render, soft clay style, studio lighting, cute",
    negative: "photo, flat, sketch",
  },
};
// Sempre enviado junto com o prompt negativo do usuário.
const baseNegative =
  "lowres, watermark, text, signature, deformed, bad anatomy";

// family: "sd1" aceita até 576 px sem kudos; "xl" aceita até 1024 × 1024;
// "local" roda no navegador (local.js), só 512 × 512.
const Models = [
  { id: "", label: "Automático (mais rápido)", family: "sd1" },
  {
    id: "AIO Pixel Art",
    label: "AIO Pixel Art",
    family: "sd1",
    trigger: "16bitscene",
  },
  { id: "AlbedoBase XL (SDXL)", label: "AlbedoBase XL", family: "xl" },
  { id: "Juggernaut XL", label: "Juggernaut XL", family: "xl" },
  { id: "Animagine XL", label: "Animagine XL", family: "xl" },
  { id: "Dreamshaper", label: "Dreamshaper", family: "sd1" },
  { id: "Deliberate", label: "Deliberate", family: "sd1" },
  { id: "AbsoluteReality", label: "AbsoluteReality", family: "sd1" },
  { id: "Anything v5", label: "Anything v5", family: "sd1" },
  { id: "MeinaMix", label: "MeinaMix", family: "sd1" },
  { id: "stable_diffusion", label: "Stable Diffusion 1.5", family: "sd1" },
  { id: "local:sd-turbo", label: "No navegador (SD-Turbo)", family: "local" },
];
const Sizes = {
  sd1: {
    "1:1": [512, 512],
    "3:4": [448, 576],
    "4:3": [576, 448],
    "9:16": [320, 576],
    "16:9": [576, 320],
  },
  xl: {
    "1:1": [1024, 1024],
    "3:4": [896, 1152],
    "4:3": [1152, 896],
    "9:16": [768, 1344],
    "16:9": [1344, 768],
  },
};
Sizes.local = { "1:1": [512, 512] };
const Steps = { sd1: 20, xl: 25, local: 1 };
