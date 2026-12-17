"use strict";
const $ = (id) => document.getElementById(id);
const icons = {
  spark: "M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM19 2V8M16 5H22",
  wand: "M3 18L16 5L19 8L6 21ZM12 9L15 12M6 2V8M3 5H9M19 14V20M16 17H22",
  help: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.1",
  moon: "M21 14A10 10 0 0 1 10 3A9.5 9.5 0 1 0 21 14Z",
  download: "M12 3V15M7 10L12 15L17 10M3 15V20H21V15",
  upload: "M12 16V3M7 8L12 3L17 8M3 15V20H21V15",
  dice: "M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3M7 7v.4M17 17v.4M12 12v.4M7 17v.4M17 7v.4",
  shuffle:
    "M3 6H6Q8 6 10 9L15 17H21L18 14M21 17L18 20M3 18H6L9 15M14 8L16 6H21L18 3M21 6L18 9",
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  expand: "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
  tune: "M3 7H7M11 7H21M3 17H13M17 17H21M7 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  reset: "M3 4V10H9M3 10A9 9 0 1 1 4 17",
  edit: "M3 21L4 16L17 3L21 7L8 20ZM14 6L18 10",
};
document
  .querySelectorAll("[data-i]")
  .forEach((el) =>
    el.insertAdjacentHTML(
      "afterbegin",
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        icons[el.dataset.i] +
        '"/></svg>',
    ),
  );
const pressed = (el, on) => el.setAttribute("aria-pressed", String(on));
let timer;
function notice(message) {
  clearTimeout(timer);
  $("toast").textContent = message;
  $("toast").hidden = false;
  timer = setTimeout(() => ($("toast").hidden = true), 4000);
}
$("theme").onclick = () => document.documentElement.classList.toggle("dark");
$("help").onclick = () => $("guide").showModal();
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("expand").onclick = () => $("preview").classList.toggle("large");
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("preview").classList.remove("large");
});

// Paletas internas e cópias locais editáveis.
const colors = (str) => str.split(" ").map((c) => "#" + c);
const presets = {
  "Sunset 16": colors(
    "10062b 201047 35155b 522079 712b97 9442b0 c15ccc e084e1 a71c74 d72d76 f65472 ff8265 ffa965 ffcd78 fff398 fff9dd",
  ),
  "Original • sem redução": [],
  "Game Boy": colors("0f380f 306230 8bac0f 9bbc0f"),
  "PICO-8": colors(
    "000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436 29adff 83769c ff77a8 ffccaa",
  ),
  "NES • 32": colors(
    "000000 7c7c7c bcbcbc f8f8f8 0000fc 0078f8 3cbcfc a4e4fc 0000bc 0058f8 6888fc b8b8f8 4428bc 6844fc 9878f8 d8b8f8 940084 d800cc f878f8 f8b8f8 a80020 e40058 f85898 f8a4c0 a81000 f83800 f87858 f0d0b0 007800 00b800 58d854 b8f8b8",
  ),
  Oceano: colors("0b132b 1c2541 3a506b 38799b 5bc0be 6fffe9 b9f7ff f6ffff"),
};
let custom = {};
try {
  const data = JSON.parse(localStorage.getItem("pixora.palettes") || "{}");
  for (const [k, v] of Object.entries(data)) {
    if (
      !(k in presets) &&
      Array.isArray(v) &&
      v.length >= 2 &&
      v.length <= 32 &&
      v.every((c) => /^#[0-9a-f]{6}$/i.test(c))
    )
      custom[k] = v;
  }
} catch {}
const palette = () => ({ ...presets, ...custom })[$("palette").value];
function options(name = "Sunset 16") {
  $("palette").replaceChildren(
    ...Object.keys({ ...presets, ...custom }).map(
      (k) => new Option(k in presets ? tr(k) : k, k),
    ),
  );
  $("palette").value = name;
  swatches();
}
function swatches() {
  $("swatches").replaceChildren(
    ...palette().map((c, i) => {
      const b = document.createElement("button");
      b.style.background = c;
      b.title = tr("Editar") + " " + c;
      b.onclick = () => edit(i);
      return b;
    }),
  );
}
let draft;
function edit(index) {
  const key = $("palette").value;
  $("name").value = custom[key] ? key : "";
  $("remove").hidden = !custom[key];
  $("error").textContent = "";
  draft = palette().length ? [...palette()] : ["#111111", "#ffffff"];
  fields();
  $("colors").showModal();
  if (index !== undefined) $("list").children[index].firstChild.click();
}
function fields() {
  $("add").disabled = draft.length >= 32;
  $("list").replaceChildren(
    ...draft.map((c, i) => {
      const row = document.createElement("div"),
        input = document.createElement("input"),
        del = document.createElement("button");
      row.className = "row";
      input.type = "color";
      input.value = c;
      input.setAttribute("aria-label", tr("Cor") + " " + (i + 1));
      input.oninput = () => (draft[i] = input.value);
      del.textContent = "×";
      del.title = tr("Remover cor");
      del.disabled = draft.length <= 2;
      del.onclick = () => {
        draft.splice(i, 1);
        fields();
      };
      row.append(input, del);
      return row;
    }),
  );
}
function persist(next, key) {
  try {
    localStorage.setItem("pixora.palettes", JSON.stringify(next));
  } catch {
    notice(tr("Armazenamento bloqueado. Paleta válida só nesta sessão."));
  }
  custom = next;
  options(key);
  $("colors").close();
  update();
}
$("edit").onclick = () => edit();
$("add").onclick = () => {
  draft.push("#8151f5");
  fields();
};
$("save").onclick = () => {
  const k = $("name").value.trim();
  if (!k || k in presets || (k in custom && k !== $("palette").value)) {
    $("error").textContent = tr("Escolha um nome disponível.");
    return;
  }
  persist({ ...custom, [k]: draft }, k);
};
$("remove").onclick = () => {
  const next = { ...custom };
  if (confirm(tr("Excluir esta paleta?"))) {
    delete next[$("palette").value];
    persist(next);
  }
};
options();

// Reduz a imagem em um canvas auxiliar e amplia sem interpolar.
const out = $("output"),
  ctx = out.getContext("2d");
const buffer = document.createElement("canvas"),
  aux = buffer.getContext("2d", { willReadFrequently: true });
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let source,
  before = false,
  frame;
function render(exporting = false) {
  if (!source) return;
  const w = source.width,
    h = source.height;
  out.width = w;
  out.height = h;
  $("dimensions").textContent = w + " × " + h + " px";
  if (before && !exporting) {
    ctx.drawImage(source, 0, 0);
    $("resolution").textContent = tr("Original");
    return;
  }
  const block = +$("size").value;
  const cols = (buffer.width = Math.ceil(w / block)),
    rows = (buffer.height = Math.ceil(h / block));
  $("resolution").textContent = cols + " × " + rows + " " + tr("blocos");
  aux.imageSmoothingQuality = "high";
  aux.drawImage(source, 0, 0, cols, rows);
  const image = aux.getImageData(0, 0, cols, rows),
    d = image.data;
  const pal = palette().map((hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16)),
  );
  const contrast = 1 + $("contrast").value / 100;
  const gray = $("gray").checked,
    dith = $("dither").checked;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (!d[i + 3]) continue;
    const bias =
      128 * (1 - contrast) +
      (dith
        ? (bayer[((p % cols) & 3) + 4 * (Math.floor(p / cols) & 3)] - 7.5) * 4
        : 0);
    let r = d[i] * contrast + bias,
      g = d[i + 1] * contrast + bias,
      b = d[i + 2] * contrast + bias;
    let min = Infinity,
      best;
    for (let k = 0; k < pal.length; k++) {
      const c = pal[k],
        dist = 2 * (r - c[0]) ** 2 + 3 * (g - c[1]) ** 2 + (b - c[2]) ** 2;
      if (dist < min) {
        min = dist;
        best = c;
      }
    }
    if (best) {
      r = best[0];
      g = best[1];
      b = best[2];
    }
    if (gray) r = g = b = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  aux.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buffer, 0, 0, cols * block, rows * block);
  if ($("grid").checked && block > 1) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "#14092340";
    for (let x = block; x < w; x += block) ctx.fillRect(x, 0, 1, h);
    for (let y = block; y < h; y += block) ctx.fillRect(0, y, w, 1);
  }
}
function update(original = false) {
  before = original;
  pressed($("original"), before);
  pressed($("pixel"), !before);
  $("px").textContent = $("size").value + " px";
  $("percent").textContent = $("contrast").value + "%";
  for (const id of ["size", "contrast"]) {
    const s = $(id);
    s.style.setProperty(
      "--v",
      (100 * (s.value - s.min)) / (s.max - s.min) + "%",
    );
  }
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => render());
}
$("original").onclick = () => update(true);
$("pixel").onclick = () => update();
$("palette").onchange = () => {
  swatches();
  update();
};
for (const k of ["size", "gray", "contrast", "grid", "dither"])
  $(k).oninput = () => update();
$("reset").onclick = () => {
  $("size").value = 6;
  $("contrast").value = 0;
  for (const k of ["gray", "grid", "dither"]) $(k).checked = false;
  options();
  update();
};
$("download").onclick = () => {
  render(true);
  out.toBlob((blob) => {
    if (!blob) return notice(tr("Falha ao criar PNG."));
    const link = document.createElement("a");
    link.download = "pixora-" + Date.now() + ".png";
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }, "image/png");
  if (before) render();
};

// Importação local e seleção dos resultados da sessão.
async function decode(src) {
  const img = new Image();
  try {
    img.src = src;
    await img.decode();
    const s = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * s));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    if (src.startsWith("blob:")) URL.revokeObjectURL(src);
  }
}
function selectImage(image, button) {
  source = image;
  for (const el of $("gallery").children) pressed(el, el === button);
  $("download").disabled = false;
  update();
}
function addImage(canvas, seed, activate = true) {
  const b = document.createElement("button"),
    thumb = new Image();
  const mini = document.createElement("canvas");
  mini.width = 120;
  mini.height = Math.max(
    1,
    Math.min(160, Math.round((120 * canvas.height) / canvas.width)),
  );
  mini.getContext("2d").drawImage(canvas, 0, 0, mini.width, mini.height);
  thumb.src = mini.toDataURL();
  b.dataset.seed = seed ?? "";
  thumb.alt = b.title =
    seed != null ? tr("Seed") + " " + seed : tr("Imagem local");
  b.append(thumb);
  b.onclick = () => {
    selectImage(canvas, b);
    if (seed != null) {
      $("seed").value = seed;
      $("advanced").open = true;
      notice(tr("Seed") + " " + seed);
    }
    showPreview();
  };
  $("gallery").prepend(b);
  if ($("gallery").childElementCount > 8) $("gallery").lastChild.remove();
  if (activate) selectImage(canvas, b);
}
function showPreview() {
  if (innerWidth <= 900) $("preview").scrollIntoView({ behavior: "smooth" });
}
function mode(local) {
  $("generate").hidden = local;
  $("local").hidden = !local;
  pressed($("ai"), !local);
  pressed($("upload"), local);
}
$("upload").onclick = () => mode(true);
$("ai").onclick = () => mode(false);
$("pick").onclick = () => $("file").click();
const acceptedImage = /^image\/(png|jpeg|webp|gif)$/i;
const maxImageBytes = 25 * 1024 ** 2;
async function loadFile(file) {
  if (!file) return;
  if (!acceptedImage.test(file.type) || file.size > maxImageBytes)
    return notice(tr("Escolha PNG, JPEG, WebP ou GIF até 25 MB."));
  try {
    addImage(await decode(URL.createObjectURL(file)));
    showPreview();
    return true;
  } catch {
    notice(tr("Não foi possível abrir a imagem."));
  }
}
async function loadFiles(files) {
  for (const file of Array.from(files)) await loadFile(file);
}
$("file").onchange = (e) => {
  const files = Array.from(e.target.files);
  e.target.value = "";
  void loadFiles(files);
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  void loadFiles(e.dataTransfer.files);
};
document.onpaste = (e) => {
  if (e.clipboardData.files.length) {
    e.preventDefault();
    void loadFiles(e.clipboardData.files);
  }
};

update();
decode(sample)
  .then((img) => {
    if (!source) selectImage(img);
  })
  .catch(() => notice(tr("Escolha uma imagem para começar.")));

let count = 1;
for (let n = 1; n <= 4; n++) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = n;
  pressed(b, n === 1);
  b.onclick = () => {
    count = n;
    for (const el of $("amount").children) pressed(el, b === el);
    $("go").lastChild.textContent = generateTitle(n);
  };
  $("amount").append(b);
}
const ideas = [
  "Um pequeno robô cuidando de um jardim na Lua, pixel art em tons pastel",
  "Uma viela japonesa à noite, letreiros de neon e chuva, 16 bits",
  "Um farol numa ilha flutuante ao amanhecer, pixel art",
  "Um gato laranja preparando poções, personagem de um jogo aconchegante",
];
let idea = Math.floor(Math.random() * ideas.length);
$("idea").onclick = () => {
  suggestion = ideas[idea++ % ideas.length];
  $("prompt").value = tr(suggestion);
};
// Estilos e modelos ao estilo Perchance, sobre o AI Horde.
function remember(key, value) {
  try {
    localStorage.setItem("pixora." + key, value);
  } catch {}
}
function recall(key) {
  try {
    return localStorage.getItem("pixora." + key);
  } catch {}
}
$("style").replaceChildren(
  ...Object.entries(Styles).map(([id, s]) => new Option(s.label, id)),
);
$("style").value = recall("style") in Styles ? recall("style") : "pixel";
$("style").onchange = () => remember("style", $("style").value);
let modelStatus = null,
  modelStatusTime = 0,
  localSupport = null,
  localReady = false;
const isLocal = (m) => m.family === "local";
const currentModel = () =>
  Models.find((m) => m.id === $("model").value) || Models[0];
function modelOptions() {
  const selected = $("model").value || recall("model") || "";
  $("model").replaceChildren(
    ...Models.map((m) => {
      let text = tr(m.label);
      let off = false;
      if (isLocal(m)) {
        off = localSupport === false;
        if (off) text += " • " + tr("sem WebGPU");
      } else if (modelStatus && m.id) {
        const live = modelStatus[m.id];
        off = !live?.count;
        text += off ? " • " + tr("indisponível") : " • " + live.count + " GPU";
      }
      const option = new Option(text, m.id);
      option.disabled = off;
      return option;
    }),
  );
  const option = [...$("model").options].find((o) => o.value === selected);
  $("model").value = option && !option.disabled ? selected : "";
  modelInfo();
}
function modelInfo() {
  const m = currentModel();
  const local = isLocal(m);
  $("ratio").disabled = local;
  if (local) $("ratio").value = "1:1";
  $("privacy").textContent = tr(
    local
      ? "O prompt fica neste aparelho."
      : "O prompt será enviado ao AI Horde.",
  );
  $("local-remove").hidden = !(local && localReady);
  if (local) {
    $("model-info").textContent =
      tr(
        "Roda na sua placa de vídeo, sem fila e sem internet depois do download. Baixa cerca de 2,5 GB na primeira vez. Só 512 × 512, e o prompt negativo não se aplica. Modelo SD-Turbo, licença não comercial da Stability AI.",
      ) + (localReady ? " " + tr("Modelo já baixado.") : "");
    return;
  }
  const live = modelStatus && m.id ? modelStatus[m.id] : null;
  let text = m.id
    ? tr(
        m.family === "xl"
          ? "Modelo SDXL: imagens maiores, fila mais lenta."
          : "Modelo SD 1.5: rápido, até 576 px.",
      )
    : tr("O AI Horde escolhe qualquer modelo livre.");
  if (live?.count && live.eta)
    text +=
      " " +
      tr("Espera estimada") +
      ": ~" +
      Math.max(1, Math.round(live.eta / 60)) +
      " " +
      tr("min");
  $("model-info").textContent = text;
}
async function refreshModels() {
  if (Date.now() - modelStatusTime < 120000) return;
  modelStatusTime = Date.now();
  try {
    modelStatus = await Horde.models();
  } catch {
    modelStatus = null;
  }
  modelOptions();
}
$("model").onchange = () => {
  remember("model", $("model").value);
  modelInfo();
};
Local.supported().then(async (ok) => {
  localSupport = ok;
  localReady = ok && (await Local.downloaded());
  modelOptions();
});
$("local-remove").onclick = async () => {
  if (controller) return;
  await Local.remove().catch(() => {});
  localReady = false;
  modelInfo();
  notice(tr("Modelo local removido deste navegador."));
};
$("negative").value = recall("negative") || "";
$("negative").oninput = () => remember("negative", $("negative").value);
$("advanced").ontoggle = () => {
  if ($("advanced").open) void refreshModels();
};
modelOptions();
void refreshModels();
function buildJob(prompt, seed) {
  const style = Styles[$("style").value] || Styles.none;
  const model = currentModel();
  const [width, height] =
    Sizes[model.family][$("ratio").value] || Sizes[model.family]["1:1"];
  return {
    prompt: [model.trigger, prompt, style.prompt].filter(Boolean).join(", "),
    negative: [
      ...new Set(
        [$("negative").value, style.negative, baseNegative]
          .join(",")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    ].join(", "),
    width,
    height,
    seed,
    steps: Steps[model.family],
    model: model.id,
  };
}

const randomSeed = () => Math.floor(Math.random() * 4294967293);
$("shuffle").onclick = () => ($("seed").value = randomSeed());
let controller;
$("stop").onclick = () => {
  controller?.abort();
  $("stop").hidden = true;
  statusLine("Cancelando…");
};
$("generate").onsubmit = async (e) => {
  e.preventDefault();
  const prompt = $("prompt").value.trim();
  if (!prompt || controller) return;
  controller = new AbortController();
  const { signal } = controller;
  const seed = $("seed").value === "" ? randomSeed() : Number($("seed").value);
  const total = count,
    initial = source;
  const local = isLocal(currentModel());
  if (
    local &&
    !localReady &&
    !confirm(
      tr(
        "O Pixora vai baixar cerca de 2,5 GB uma única vez e guardar neste navegador. Continuar?",
      ),
    )
  ) {
    controller = null;
    return;
  }
  $("stop").hidden = false;
  $("go").disabled = true;
  try {
    for (let i = 0; i < total; i++) {
      const report = (key, pos, wait) =>
        statusLine(key, i + 1, total, pos, wait);
      const job = buildJob(prompt, seed + i);
      let item;
      if (local) {
        try {
          item = await Local.generate(job, signal, report);
        } catch (err) {
          if (signal.aborted) throw err;
          console.error(err);
          throw Error(
            err?.name === "QuotaExceededError"
              ? "Sem espaço para guardar o modelo neste navegador."
              : "Não foi possível rodar o modelo no navegador.",
          );
        }
        localReady = true;
        modelInfo();
      } else {
        report("Enviando ao AI Horde…");
        item = await Horde.generate(job, signal, report);
      }
      const canvas = await decode(item.src);
      signal.throwIfAborted();
      addImage(canvas, item.seed ?? seed + i, source === initial);
    }
    statusLine("Geração concluída. Selecione uma miniatura para usar a seed.");
    notice(tr("Imagem disponível na galeria."));
  } catch (err) {
    statusLine(
      signal.aborted
        ? "Geração cancelada."
        : err instanceof TypeError
          ? "Sem conexão com o AI Horde. Verifique a rede ou use Upload."
          : err.message,
    );
  } finally {
    controller = null;
    $("go").disabled = false;
    $("stop").hidden = true;
  }
};

// Mantém a prévia à vista ao ajustar cores abaixo da dobra no celular.
let miniTimer;
const floating = document.createElement("canvas");
floating.id = "floating";
floating.hidden = true;
floating.setAttribute("aria-hidden", "true");
document.body.append(floating);
function mobilePreview() {
  if (innerWidth > 900 || $("stage").getBoundingClientRect().bottom > 100)
    return;
  const scale = 140 / Math.max(out.width, out.height);
  floating.width = Math.max(1, Math.round(out.width * scale));
  floating.height = Math.max(1, Math.round(out.height * scale));
  floating
    .getContext("2d")
    .drawImage(out, 0, 0, floating.width, floating.height);
  floating.hidden = false;
  clearTimeout(miniTimer);
  miniTimer = setTimeout(() => (floating.hidden = true), 1700);
}
$("settings").addEventListener("input", () =>
  requestAnimationFrame(() => requestAnimationFrame(mobilePreview)),
);
$("settings").addEventListener("click", (e) => {
  if (e.target.closest("#reset")) requestAnimationFrame(mobilePreview);
});

// Track only static labels. User input and palette names stay untouched.
const labels = [];
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  if (
    node.parentElement.closest(
      "script,style,textarea,#palette,#language,#go,#gallery,#model,#model-info,#privacy",
    )
  )
    continue;
  const key = node.nodeValue.trim().replace(/\s+/g, " ");
  if (translations[key])
    labels.push(() => (node.nodeValue = tr(key) + (key === "Seed" ? " " : "")));
}
for (const el of document.querySelectorAll("[placeholder],[aria-label]")) {
  for (const attr of ["placeholder", "aria-label"]) {
    const key = el.getAttribute(attr);
    if (translations[key]) labels.push(() => el.setAttribute(attr, tr(key)));
  }
}
let suggestion = $("prompt").value.trim();
$("prompt").addEventListener("input", () => (suggestion = null));
function applyLanguage(next) {
  language = locales.includes(next) ? next : "pt-BR";
  $("language").value = language;
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  document.title = "Pixora • " + tr("Estúdio de pixel art");
  labels.forEach((fn) => fn());
  $("language").title = tr("Idioma");
  if (suggestion) $("prompt").value = tr(suggestion);
  $("go").lastChild.textContent = generateTitle(count);
  options($("palette").value);
  modelOptions();
  for (const button of $("gallery").children) {
    const seed = button.dataset.seed;
    button.title = button.firstChild.alt = seed
      ? tr("Seed") + " " + seed
      : tr("Imagem local");
  }
  if (lastStatus) statusLine(...lastStatus);
  $("toast").hidden = true;
  update(before);
}
$("language").onchange = () => {
  applyLanguage($("language").value);
  try {
    localStorage.setItem("pixora.language", language);
  } catch {}
  if (location.protocol.startsWith("http")) {
    const url = new URL(location.href);
    url.searchParams.set("lang", language);
    history.replaceState(null, "", url);
  }
};
let initialLanguage;
try {
  initialLanguage = localStorage.getItem("pixora.language");
} catch {}
const linkedLanguage = new URLSearchParams(location.search).get("lang");
applyLanguage(
  locales.includes(linkedLanguage) ? linkedLanguage : initialLanguage,
);
