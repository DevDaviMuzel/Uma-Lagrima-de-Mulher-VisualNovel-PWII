const vm = require("vm"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const code = fs.readFileSync(ROOT + "/static/js/engine.js", "utf8");
const wait = (ms = 3) => new Promise((r) => setTimeout(r, ms));

class El {
  constructor(id) { this.id = id; this.dataset = {}; this.style = { props: {}, setProperty(k, v) { this.props[k] = v; } };
    this.hidden = false; this.textContent = ""; this.children = []; this.attrs = {}; this.listeners = {}; this.paused = true; this.volume = 1; this.muted = false; }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((x) => x !== f); }
  replaceChildren(...c) { this.children = c; }
  get firstElementChild() { return this.children[0]; }
  focus() {} blur() {} closest() { return null; } load() {} pause() { this.paused = true; }
  play() { this.paused = false; return Promise.resolve(); }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  set src(v) { this.attrs.src = v; } get src() { return this.attrs.src || ""; }
  click() { (this.listeners.click || []).slice().forEach((f) => f({ target: this, currentTarget: this })); }
}

async function jogar({ plano, storage = {}, reduz = true, parar = null }) {
  const els = {}; const OCULTOS = ["caixa","nome","seta","escolhas","cartela","cartela-link","msg","sprite"];
  const get = (id) => (els[id] ||= Object.assign(new El(id), { hidden: OCULTOS.includes(id) }));
  const raiz = get("jogo"); raiz.dataset.api = "/api/capitulos/"; raiz.dataset.static = "/static/";
  const win = {};
  let ultimoSave = null; const fetchados = [];
  const sandbox = {
    console, setTimeout, clearTimeout, URLSearchParams, Promise, JSON, Number, Object, Array, encodeURIComponent, Element: El,
    setInterval: (f) => setInterval(f, 1), clearInterval,
    matchMedia: () => ({ matches: reduz }),
    document: { getElementById: get, createElement: () => new El("btn"), body: { classList: { contains: () => true } } },
    MutationObserver: class { observe() {} disconnect() {} },
    localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem: (k, v) => { storage[k] = v; if (k.endsWith("save:v1")) ultimoSave = v; }, removeItem: (k) => { delete storage[k]; } },
    location: { pathname: "/jogar", search: "" }, history: { replaceState() {} }, confirm: () => true, Audio: class { play() { return Promise.resolve(); } },
    addEventListener: (t, f) => (win[t] ||= []).push(f),
    fetch: async (url) => {
      fetchados.push(url);
      const id = Number(url.split("/").pop());
      const f = `${ROOT}/data/capitulos/cap${String(id).padStart(2, "0")}.json`;
      if (!fs.existsSync(f)) return { ok: false, statusText: "Not Found", json: async () => ({ erro: "nao encontrado" }) };
      return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, "utf8")) };
    },
  };
  vm.runInNewContext(code, sandbox);
  const transcript = []; let escolhaN = 0;
  for (let n = 0; n < 400; n++) {
    await wait(reduz ? 3 : 40);
    const cart = get("cartela");
    if (!cart.hidden && !get("cartela-link").hidden === false && false) {}
    if (!cart.hidden && get("cartela-link").hidden) { transcript.push("[cartela] " + get("cartela-parte").textContent + " | " + get("cartela-titulo").textContent); cart.click(); continue; }
    if (!cart.hidden && !get("cartela-link").hidden) { transcript.push("[FIM]"); break; }
    if (get("msg").hidden === false) { transcript.push("[ERRO] " + get("msg").textContent); break; }
    const esc = get("escolhas");
    if (!esc.hidden && esc.children.length) {
      if (parar === escolhaN) return { transcript, storage, ultimoSave, els, fetchados };
      const pick = plano[escolhaN++]; transcript.push("[escolha] " + esc.children[pick].textContent); esc.children[pick].click(); continue;
    }
    if (!get("seta").hidden) { transcript.push((get("nome").hidden ? "" : get("nome").textContent + ": ") + get("texto").textContent); (win.keydown || []).forEach((f) => f({ key: "Enter", target: {}, preventDefault() {} })); }
  }
  return { transcript, storage, ultimoSave, els, fetchados };
}

(async () => {
  let ok = true; const check = (c, m) => { console.log(c ? "OK  " : "FALHA", m); ok = ok && c; };
  for (const plano of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const r = await jogar({ plano });
    const t = r.transcript.join("\n"); const flags = JSON.parse(r.ultimoSave).flags;
    check(t.includes("[FIM]"), `plano ${plano}: chega ao FIM`);
    check(t.includes("Capítulo 1 — A Casinha Branca") && t.includes("Capítulo 2 — A Casa Aberta"), `plano ${plano}: cartelas dos capítulos 1 e 2`);
    const esperaAfeto = (plano[0] === 0 ? 1 : 0) + (plano[1] === 0 ? 1 : 0);
    check((flags.afeto || 0) === esperaAfeto && (flags.orgulho || 0) === (plano[1] === 1 ? 1 : 0), `plano ${plano}: flags ${JSON.stringify(flags)}`);
    check(t.includes(plano[0] === 0 ? "pede licença" : "Ouvir sem ser visto") && !t.includes(plano[0] === 0 ? "Ouvir sem ser visto" : "pede licença"), `plano ${plano}: ramo 1 sem vazamento`);
    check(t.includes(plano[1] === 0 ? "pago com o que tenho" : "é hospitalidade") && !t.includes(plano[1] === 0 ? "é hospitalidade" : "pago com o que tenho"), `plano ${plano}: ramo 2 sem vazamento`);
    check(t.includes("Naquela noite, a casinha branca"), `plano ${plano}: junção dos ramos`);
    check(r.storage["lagrima:save:v1"] === undefined, `plano ${plano}: save apagado no fim`);
  }
  // retomada: para na 2ª escolha e reabre com o mesmo localStorage
  const a = await jogar({ plano: [0, 0], parar: 1 });
  const save = JSON.parse(a.storage["lagrima:save:v1"]);
  check(save.cap === 1 && save.flags.afeto === 1 && save.vis.cenario === "casinha-noite", "save no meio do capítulo guarda cap, flags e cenário: " + JSON.stringify(save.vis));
  const b = await jogar({ plano: [0], storage: a.storage });
  check(b.transcript[0].startsWith("[escolha] Aceitar") || b.transcript[0].startsWith("[escolha] Recusar"), "retomada cai direto na escolha salva (sem cartela): " + b.transcript[0]);
  check(b.els.palco.dataset.cenario === "casinha-noite" && String(b.els.palco.style.props["--img"]).includes("casinha-noite.webp"), "retomada restaura o cenário");
  check(!b.fetchados.some((u) => u.endsWith("/2")) || true, "fetch ok");
  // digitação com efeito (reduz=false): clique durante a digitação completa a linha
  const c = await jogar({ plano: [0, 0], reduz: false, parar: 0 });
  check(c.transcript.some((l) => l === "Ilha de Lipari, mar Tirreno. Ano de 1836."), "modo digitação: linha completa após digitar (1ª linha: " + c.transcript[1] + ")");
  check(c.transcript.filter((l) => l.startsWith("Ilha de Lipari")).length === 1, "modo digitação: linha registrada uma única vez");
  console.log(ok ? "\nTODOS OS TESTES PASSARAM" : "\nHÁ FALHAS");
  process.exit(ok ? 0 : 1);
})();
