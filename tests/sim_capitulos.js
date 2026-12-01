const vm = require("vm"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const code = fs.readFileSync(ROOT + "/public/static/js/engine.js", "utf8");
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
    console, setTimeout, clearTimeout, URLSearchParams, Promise, JSON, Number, Object, Array, encodeURIComponent, Element: El, performance: { now: () => Date.now() }, Image: class { decode() { return Promise.resolve(); } set src(v) {} },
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
  const OP1 = ["Ah, Miguel! Você e tuas frases…", "Não tem outros deveres mais importantes do que me procurar?", "Você é insistente, já disse para não gastar tanto de seu tempo correndo atrás de mim…"];
  const OP2 = ["Eu confio em você, sentirei saudades!", "Ainda assim não me conformo com sua partida, certeza que é necessário?", "Sua partida me dói! Mas prometo que tentarei lidar com isso. Adeus, pai."];
  const OP3 = ["Eu somente estava de passagem!", "Rosalina precisava de ajuda para consertar uma pia!", "Acho melhor eu ir embora…"];
  const OP4 = ["Não! Me solte!", "Não se atreva a me encostar!", "Velho maldito!"];
  const OP5 = ["Adoraria dançar com você, entretanto… meu sapato está me causando tamanho desconforto, preciso subir trocá-lo… até breve, querido!", "(Ignorar)", "Que cavalheirismo da sua parte! É claro que aceito uma dança, vamos?"];
  const falas = (t, s) => t.split("\n").filter((l) => l.startsWith("Rosalina: ") || l.startsWith("Miguel: ")).some((l) => l.endsWith(s));
  let n = 0;
  for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) for (const c of [0, 1, 2]) for (const d of [0, 1, 2]) for (const e of [0, 1, 2]) {
    if (!((a + b + c + d + e) % 3 === 0 || (a === b && b === c) || e === d)) continue; // amostra de combinações (todas as opções de cada escolha são cobertas)
    n++;
    const r = await jogar({ plano: [a, b, c, d, e] });
    const t = r.transcript.join("\n");
    const tag = `plano ${[a, b, c, d, e]}`;
    if (!(t.includes("[FIM]") && !t.includes("[ERRO]"))) { check(false, `${tag}: chega ao FIM sem erro`); continue; }
    for (let k = 1; k <= 4; k++) if (!t.includes(`Capítulo ${k} — `)) check(false, `${tag}: cartela do capítulo ${k}`);
    const diz = (ops, pick, quem) => falas(t, ops[pick]) && ops.every((o, i) => i === pick || !t.split("\n").some((l) => l.startsWith(quem + ": ") && l.endsWith(o)));
    if (!diz(OP1, a, "Rosalina") || !diz(OP2, b, "Rosalina") || !diz(OP3, c, "Miguel") || !diz(OP4, d, "Miguel") || (e !== 1 && !diz(OP5, e, "Rosalina")))
      check(false, `${tag}: fala escolhida confere / sem vazamento`);
    if (b === 1 && !t.includes("Maffei: Vai valer a pena, eu te garanto!")) check(false, `${tag}: Maffei responde na opção 2`);
    if (b !== 1 && t.includes("Vai valer a pena")) check(false, `${tag}: Maffei só responde na opção 2`);
    if (!t.includes("Rosalina amou pela primeira vez")) check(false, `${tag}: final do capítulo 4`);
  }
  check(true, `${n} caminhos jogados do cap. 1 ao FIM, sem erro nem vazamento de ramo`);
  for (const [nome, plano, ops] of [["cap.1 escolha 1", [], OP1], ["cap.1 escolha 2", [0], OP2], ["cap.2 escolha 1", [0, 0], OP3], ["cap.2 escolha 2", [0, 0, 0], OP4], ["cap.4 escolha", [0, 0, 0, 0], OP5]]) {
    const r = await jogar({ plano, parar: plano.length });
    const botoes = r.els["escolhas"].children.map((b) => b.textContent);
    check(JSON.stringify(botoes) === JSON.stringify(ops), `${nome}: botões = roteiro`);
  }
  console.log(ok ? "\nTUDO OK" : "\nHÁ FALHAS"); process.exit(ok ? 0 : 1);
})();