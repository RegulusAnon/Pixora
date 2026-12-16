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
      const detail = await response.json().catch(() => ({}));
      throw Error(
        "AI Horde (" +
          response.status +
          ") " +
          (detail.message || "Tente mais tarde."),
      );
    }
    return response.json();
  }

  async function generate(prompt, width, height, seed, signal, report) {
    let id;
    try {
      const job = await request("async", signal, {
        prompt,
        nsfw: false,
        censor_nsfw: true,
        r2: false,
        shared: false,
        params: { width, height, seed: String(seed), steps: 18, n: 1 },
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
        report(
          state.processing
            ? "Desenhando…"
            : "Fila comunitária • posição " +
                state.queue_position +
                (wait ? " • ~" + wait + " min" : ""),
        );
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
  return { generate };
})();
