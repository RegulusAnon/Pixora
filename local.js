// Geração no próprio navegador com SD-Turbo (ONNX Runtime Web + WebGPU).
// Pipeline de 1 passo baseado em web-txt2img (MIT) e no exemplo sd-turbo do
// ONNX Runtime. Os pesos (~2,5 GB) vêm do Hugging Face e ficam no Cache
// Storage do navegador depois do primeiro download.
const Local = (() => {
  const base = "https://huggingface.co/schmuell/sd-turbo-ort-web/resolve/main/";
  const ortUrl =
    "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.mjs";
  const cacheName = "pixora-sd-turbo-v1";
  const models = {
    text_encoder: {
      path: "text_encoder/model.onnx",
      size: 681e6,
      opt: {
        freeDimensionOverrides: { batch_size: 1 },
        preferredOutputLocation: { last_hidden_state: "gpu-buffer" },
      },
    },
    unet: {
      path: "unet/model.onnx",
      size: 1730e6,
      opt: {
        freeDimensionOverrides: {
          batch_size: 1,
          num_channels: 4,
          height: 64,
          width: 64,
          sequence_length: 77,
        },
      },
    },
    vae_decoder: {
      path: "vae_decoder/model.onnx",
      size: 99e6,
      opt: {
        freeDimensionOverrides: {
          batch_size: 1,
          num_channels_latent: 4,
          height_latent: 64,
          width_latent: 64,
        },
      },
    },
  };
  const tokenizerFiles = ["tokenizer/vocab.json", "tokenizer/merges.txt"];
  const totalBytes = Object.values(models).reduce((a, m) => a + m.size, 0);
  const sigma = 14.6146;
  const vaeScale = 0.18215;

  let ort, sessions, tokenizer, loading;

  async function supported() {
    try {
      if (!navigator.gpu || !globalThis.caches) return false;
      const adapter = await navigator.gpu.requestAdapter();
      return !!adapter && adapter.features.has("shader-f16");
    } catch {
      return false;
    }
  }

  async function downloaded() {
    try {
      const cache = await caches.open(cacheName);
      for (const m of Object.values(models))
        if (!(await cache.match(base + m.path))) return false;
      return true;
    } catch {
      return false;
    }
  }

  async function remove() {
    for (const s of Object.values(sessions || {})) await s.release?.();
    sessions = null;
    loading = null;
    await caches.delete(cacheName);
  }

  // Lê do cache ou baixa, gravando no cache ao mesmo tempo (tee), para não
  // manter duas cópias de quase 2 GB na memória.
  async function fetchModel(path, signal, onBytes) {
    const url = base + path;
    const cache = await caches.open(cacheName);
    let response = await cache.match(url);
    let saving = null;
    if (!response) {
      const remote = await fetch(url, { signal, credentials: "omit" });
      if (!remote.ok || !remote.body) throw Error("HTTP " + remote.status);
      const [toCache, toRead] = remote.body.tee();
      saving = cache
        .put(
          url,
          new Response(toCache, {
            headers: {
              "content-length": remote.headers.get("content-length") || "",
            },
          }),
        )
        .catch(() => toCache.cancel?.().catch(() => {}));
      response = new Response(toRead, { headers: remote.headers });
    }
    // Com content-length, grava direto num único buffer; sem ele, junta pedaços.
    const length = Number(response.headers.get("content-length")) || 0;
    const reader = response.body.getReader();
    let buffer = length ? new Uint8Array(length) : null;
    let chunks = buffer ? null : [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      signal?.throwIfAborted();
      if (buffer && received + value.length > buffer.length) {
        chunks = [buffer.subarray(0, received)];
        buffer = null;
      }
      if (buffer) buffer.set(value, received);
      else chunks.push(value);
      received += value.length;
      onBytes(value.length);
    }
    if (chunks) {
      buffer = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        buffer.set(c, offset);
        offset += c.length;
      }
    } else if (received < buffer.length) buffer = buffer.subarray(0, received);
    await saving;
    return buffer;
  }

  async function fetchText(path, signal) {
    const url = base + path;
    const cache = await caches.open(cacheName);
    let response = await cache.match(url);
    if (!response) {
      response = await fetch(url, { signal, credentials: "omit" });
      if (!response.ok) throw Error("HTTP " + response.status);
      await cache.put(url, response.clone()).catch(() => {});
    }
    return response.text();
  }

  async function load(signal, report) {
    if (sessions) return;
    if (!ort) {
      ort = await import(ortUrl);
      ort.env.wasm.wasmPaths = ortUrl.replace(/[^/]+$/, "");
    }
    if (!tokenizer) {
      const [vocab, merges] = await Promise.all(
        tokenizerFiles.map((f) => fetchText(f, signal)),
      );
      tokenizer = clipTokenizer(JSON.parse(vocab), merges);
    }
    let done = 0;
    const progress = () =>
      report(
        "Baixando modelo local…",
        Math.min(99, Math.floor((done / totalBytes) * 100)) + "%",
      );
    progress();
    const created = {};
    try {
      for (const [name, m] of Object.entries(models)) {
        let last = 0;
        const bytes = await fetchModel(m.path, signal, (n) => {
          done += n;
          if (Date.now() - last > 300) {
            last = Date.now();
            progress();
          }
        });
        report("Preparando a GPU…");
        created[name] = await ort.InferenceSession.create(bytes, {
          executionProviders: ["webgpu"],
          enableMemPattern: false,
          enableCpuMemArena: false,
          extra: {
            session: {
              disable_prepacking: "1",
              use_device_allocator_for_initializers: "1",
              use_ort_model_bytes_directly: "1",
              use_ort_model_bytes_for_initializers: "1",
            },
          },
          ...m.opt,
        });
        signal?.throwIfAborted();
      }
    } catch (e) {
      for (const s of Object.values(created)) await s.release?.();
      throw e;
    }
    sessions = created;
  }

  async function generate({ prompt, seed }, signal, report) {
    // Um carregamento por vez, mesmo com várias imagens pedidas.
    loading ??= load(signal, report).finally(() => (loading = null));
    await loading;
    signal?.throwIfAborted();
    report("Desenhando no navegador…");
    const ids = tokenizer(prompt);
    const encoded = await sessions.text_encoder.run({
      input_ids: new ort.Tensor("int32", ids, [1, ids.length]),
    });
    const hidden = encoded.last_hidden_state;
    const shape = [1, 4, 64, 64];
    const latent = randn(shape, seed);
    const scaled = new Float32Array(latent.length);
    const div = Math.sqrt(sigma * sigma + 1);
    for (let i = 0; i < latent.length; i++) scaled[i] = latent[i] / div;
    let out;
    try {
      out = await sessions.unet.run({
        sample: new ort.Tensor("float32", scaled, shape),
        timestep: new ort.Tensor("int64", [999n], [1]),
        encoder_hidden_states: hidden,
      });
    } finally {
      hidden.dispose?.();
    }
    const noise = (out.out_sample ?? Object.values(out)[0]).data;
    // Passo único do Euler: x0 = x - sigma * eps.
    const next = new Float32Array(latent.length);
    for (let i = 0; i < latent.length; i++)
      next[i] = (latent[i] - sigma * noise[i]) / vaeScale;
    signal?.throwIfAborted();
    const decoded = await sessions.vae_decoder.run({
      latent_sample: new ort.Tensor("float32", next, shape),
    });
    const sample = decoded.sample ?? Object.values(decoded)[0];
    return { src: await toImage(sample), seed };
  }

  function mulberry32(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randn(shape, seed) {
    const rand = mulberry32(seed);
    const data = new Float32Array(shape.reduce((a, b) => a * b, 1));
    for (let i = 0; i < data.length; i++) {
      const u = rand() || 1e-12;
      data[i] =
        Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()) * sigma;
    }
    return data;
  }

  async function toImage(t) {
    const [, , h, w] = t.dims;
    const data = t.data;
    const pixels = new Uint8ClampedArray(w * h * 4);
    const plane = w * h;
    for (let i = 0; i < plane; i++) {
      for (let c = 0; c < 3; c++)
        pixels[i * 4 + c] = (data[c * plane + i] / 2 + 0.5) * 255;
      pixels[i * 4 + 3] = 255;
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").putImageData(new ImageData(pixels, w, h), 0, 0);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    return URL.createObjectURL(blob);
  }

  // Tokenizador CLIP (BPE) igual ao do Stable Diffusion 2.x: 77 tokens,
  // completados com "!" (id 0).
  function clipTokenizer(vocab, mergesText) {
    const ranks = new Map();
    mergesText
      .split("\n")
      .filter((l) => l && !l.startsWith("#version"))
      .forEach((l, i) => ranks.set(l, i));
    const byteMap = [];
    const printable = [];
    for (let b = 33; b <= 126; b++) printable.push(b);
    for (let b = 161; b <= 172; b++) printable.push(b);
    for (let b = 174; b <= 255; b++) printable.push(b);
    let extra = 0;
    for (let b = 0; b < 256; b++)
      byteMap[b] = String.fromCodePoint(
        printable.includes(b) ? b : 256 + extra++,
      );
    const pattern =
      /<\|startoftext\|>|<\|endoftext\|>|'s|'t|'re|'ve|'m|'ll|'d|[\p{L}]+|[\p{N}]|[^\s\p{L}\p{N}]+/giu;
    const encoder = new TextEncoder();
    const cache = new Map();
    function bpe(token) {
      if (cache.has(token)) return cache.get(token);
      let word = [...token];
      word[word.length - 1] += "</w>";
      while (word.length > 1) {
        let best = -1,
          bestRank = Infinity;
        for (let i = 0; i < word.length - 1; i++) {
          const r = ranks.get(word[i] + " " + word[i + 1]);
          if (r !== undefined && r < bestRank) {
            bestRank = r;
            best = i;
          }
        }
        if (best < 0) break;
        const first = word[best],
          second = word[best + 1];
        const merged = [];
        for (let i = 0; i < word.length;) {
          if (
            i < word.length - 1 &&
            word[i] === first &&
            word[i + 1] === second
          ) {
            merged.push(first + second);
            i += 2;
          } else merged.push(word[i++]);
        }
        word = merged;
      }
      cache.set(token, word);
      return word;
    }
    const sot = vocab["<|startoftext|>"],
      eot = vocab["<|endoftext|>"];
    return (text) => {
      const clean = text
        .normalize("NFC")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      const ids = [sot];
      for (const match of clean.matchAll(pattern)) {
        const token = Array.from(
          encoder.encode(match[0]),
          (b) => byteMap[b],
        ).join("");
        for (const piece of bpe(token))
          if (piece in vocab) ids.push(vocab[piece]);
      }
      ids.length = Math.min(ids.length, 76);
      ids.push(eot);
      while (ids.length < 77) ids.push(0);
      return Int32Array.from(ids);
    };
  }

  return { supported, downloaded, remove, generate, totalBytes, clipTokenizer };
})();
