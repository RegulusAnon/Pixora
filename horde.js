// Cliente anônimo do AI Horde. Cada pedido usa uma vaga por vez.
const Horde = (() => {
  const base = "https://aihorde.net/api/v2/generate/";
  const headers = {
    "Content-Type": "application/json",
    apikey: "0000000000",
    "Client-Agent": "Pixora:1.0:github.com/RegulusAnon",
  };
  async function request(path, signal, body) {
    const response = await fetch(base + path, {
      method: body ? "POST" : "GET",
      signal,
      cache: "no-store",
      ...(body && { headers, body: JSON.stringify(body) }),
    });
    if (response.status === 429)
      throw Error("Fila cheia. Tente novamente em alguns minutos.");
    if (!response.ok) {
      let rc = "";
      try {
        const body = await response.json();
        rc = (body.rc || "") + " " + (body.message || "");
      } catch {}
      if (/upfront/i.test(rc))
        throw Error("Tamanho acima do limite gratuito. Use outro formato.");
      if (/no (valid|available) worker|NoValidWorkers/i.test(rc))
        throw Error(
          "Nenhuma GPU disponível para este modelo. Tente Automático.",
        );
      throw Error("HTTP " + response.status);
    }
    return response.json();
  }

  // Quantas GPUs atendem cada modelo agora e a espera estimada.
  async function models(signal) {
    const response = await fetch(
      "https://aihorde.net/api/v2/status/models?type=image",
      { signal, cache: "no-store", credentials: "omit" },
    );
    if (!response.ok) throw Error("HTTP " + response.status);
    const status = {};
    for (const m of await response.json())
      status[m.name] = { count: m.count, eta: m.eta };
    return status;
  }

  // O AI Horde separa o prompt negativo com "###".
  async function generate(
    { prompt, negative, width, height, seed, steps, model },
    signal,
    report,
  ) {
    let id;
    try {
      const job = await request("async", signal, {
        prompt: negative ? prompt + " ### " + negative : prompt,
        nsfw: false,
        censor_nsfw: true,
        r2: false,
        shared: false,
        ...(model && { models: [model] }),
        params: {
          width,
          height,
          seed: String(seed),
          steps,
          cfg_scale: 7,
          karras: true,
          n: 1,
        },
      });
      id = job.id;
      if (!id) throw Error("Pedido sem identificador.");
      let delay = 4000;
      while (true) {
        await new Promise((resolve) => {
          const end = () => {
            clearTimeout(timer);
            signal.removeEventListener("abort", end);
            resolve();
          };
          const timer = setTimeout(end, delay);
          signal.addEventListener("abort", end, { once: true });
        });
        signal.throwIfAborted();
        const state = await request("check/" + id, signal);
        if (state.faulted) throw Error("Falha na geração. Tente outro prompt.");
        if (state.done) break;
        const wait = Math.ceil(state.wait_time / 60);
        if (state.processing) report("Desenhando…");
        else report("Fila comunitária • posição", state.queue_position, wait);
        delay = wait > 2 ? 15000 : 6000;
      }
      const result = await request("status/" + id, signal);
      id = null;
      const item = result.generations?.[0];
      if (!item?.img || item.censored)
        throw Error("Imagem indisponível ou filtrada. Altere o prompt.");
      if (/^https:\/\//.test(item.img)) {
        const response = await fetch(item.img, { signal, credentials: "omit" });
        if (!response.ok) throw Error("A imagem expirou.");
        return {
          src: URL.createObjectURL(await response.blob()),
          seed: item.seed,
        };
      }
      return { src: "data:image/webp;base64," + item.img, seed: item.seed };
    } finally {
      if (id)
        fetch(base + "status/" + id, { method: "DELETE", headers }).catch(
          () => {},
        );
    }
  }
  return { generate, models };
})();
