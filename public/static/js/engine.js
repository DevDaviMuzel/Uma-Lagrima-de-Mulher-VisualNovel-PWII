// Motor da visual novel: busca o capítulo em /api/capitulos/<id> e executa os passos em ordem.
// Passos: cenario | sprite | musica | sfx | narra | fala | escolha | flag | ir | fim
// musica: {"arq": "x.mp3"} toca | {} para na hora | {"fade": 8} baixa o volume em 8 s e para.
// Progresso (capítulo, passo, flags, visual) fica em localStorage — sem banco de dados.
(() => {
  "use strict";

  const RAIZ = document.getElementById("jogo");
  if (!RAIZ) return;

  const BASE_API = RAIZ.dataset.api;       // "/api/capitulos/"
  const BASE_STATIC = RAIZ.dataset.static; // "/static/"
  const CHAVE_SAVE = "lagrima:save:v1";
  const CHAVE_MUDO = "lagrima:mudo";
  const PRIMEIRO_CAPITULO = 1;
  const MS_POR_LETRA = 24;
  const VOLUME_MUSICA = 0.35;
  const reduzMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = (id) => document.getElementById(id);
  const ui = {
    palco: $("palco"), sprite: $("sprite"), caixa: $("caixa"), nome: $("nome"), texto: $("texto"), seta: $("seta"),
    escolhas: $("escolhas"), cartela: $("cartela"), cartelaParte: $("cartela-parte"), cartelaTitulo: $("cartela-titulo"),
    cartelaLink: $("cartela-link"), msg: $("msg"), musica: $("musica"), mudo: $("btn-mudo"), novo: $("btn-novo"),
  };

  const visualVazio = () => ({ cenario: null, sprite: null, musica: null });
  // modo: bloqueado | digitando | aguardando | escolha | fim
  const E = { cap: null, passos: [], rotulos: Object.create(null), i: 0, flags: {}, vis: visualVazio(), modo: "bloqueado", timer: null, mudo: false };

  /* ---------------- armazenamento ---------------- */
  function salvar() {
    try { localStorage.setItem(CHAVE_SAVE, JSON.stringify({ v: 1, cap: E.cap.id, i: E.i, flags: E.flags, vis: E.vis })); } catch (_) {}
  }
  function lerSave() {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE_SAVE));
      if (s && s.v === 1 && Number.isInteger(s.cap) && Number.isInteger(s.i)) return s;
    } catch (_) {}
    return null;
  }
  function apagarSave() { try { localStorage.removeItem(CHAVE_SAVE); } catch (_) {} }

  /* ---------------- visual e áudio ---------------- */
  function aplicarVisual() {
    const v = E.vis;
    ui.palco.dataset.cenario = v.cenario || "";
    ui.palco.style.setProperty("--img", v.cenario ? `url("${BASE_STATIC}img/cenarios/${encodeURIComponent(v.cenario)}.webp")` : "none");
    aplicarSprite(v.sprite);
    tocarMusica(v.musica);
  }

  // Troca de sprite sem "fantasma": o antigo some na hora e o novo só aparece (já na posição certa) depois de carregado e decodificado.
  let seqSprite = 0;
  const urlSprite = (p) => `${BASE_STATIC}img/personagens/${encodeURIComponent(p)}.webp`;
  function aplicarSprite(s) {
    const img = ui.sprite;
    const minha = ++seqSprite; // invalida carregamentos anteriores ainda pendentes
    if (!s) {
      delete img.dataset.p;
      img.removeAttribute("src");
      img.hidden = true;
      return;
    }
    const pos = s.pos || "centro";
    if (img.dataset.p === s.p && img.getAttribute("src")) { // mesmo personagem: só muda de lado
      img.dataset.pos = pos;
      img.hidden = false;
      return;
    }
    img.hidden = true;
    img.removeAttribute("src");
    img.dataset.p = s.p;
    const url = urlSprite(s.p);
    const pronto = new Image();
    pronto.src = url;
    const mostrar = () => {
      if (minha !== seqSprite) return; // chegou outro sprite enquanto este carregava
      img.dataset.pos = pos;
      img.src = url;
      img.hidden = false;
    };
    const falhou = () => { if (minha === seqSprite) img.hidden = true; }; // arquivo ainda não existe
    if (typeof pronto.decode === "function") pronto.decode().then(mostrar, falhou);
    else { pronto.onload = mostrar; pronto.onerror = falhou; }
  }

  // Baixa os sprites do capítulo de antemão, para a troca ser instantânea.
  const pre = new Set();
  function precarregarSprites(passos) {
    for (const p of passos) {
      if (typeof p.p === "string" && p.p && !pre.has(p.p)) { pre.add(p.p); new Image().src = urlSprite(p.p); }
    }
  }
  ui.sprite.addEventListener("error", () => { ui.sprite.hidden = true; }); // arquivo ainda não existe

  function tentarMusica() {
    if (ui.musica.getAttribute("src") && ui.musica.paused) ui.musica.play().catch(() => {});
  }
  let fadeTimer = null; // fade-out da música em andamento (null = nenhum)
  function cancelarFade() {
    if (fadeTimer !== null) { clearInterval(fadeTimer); fadeTimer = null; }
  }
  function pararMusica() {
    cancelarFade();
    const m = ui.musica;
    if (m.getAttribute("src")) { m.pause(); m.removeAttribute("src"); m.load(); }
    delete m.dataset.arq;
  }
  // Baixa o volume aos poucos durante `seg` segundos e então para a música.
  // Usa o relógio (não contagem de ticks), então termina no tempo certo mesmo com a aba em segundo plano.
  function sumirMusica(seg) {
    const m = ui.musica;
    if (!m.getAttribute("src") || m.paused) return pararMusica();
    cancelarFade();
    const v0 = m.volume, t0 = performance.now(), dur = seg * 1000;
    fadeTimer = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / dur);
      if (t >= 1) return pararMusica();
      m.volume = v0 * (1 - t) ** 2; // curva quadrática: o volume cai de forma mais natural ao ouvido que a linear
    }, 50);
  }
  function tocarMusica(arq) {
    const m = ui.musica;
    if (!arq) {
      // durante um fade, outras atualizações visuais (cenário/sprite) não podem cortar a música
      if (fadeTimer === null) pararMusica();
      return;
    }
    cancelarFade();
    if (m.dataset.arq !== arq) {
      m.dataset.arq = arq;
      m.src = `${BASE_STATIC}audio/${encodeURIComponent(arq)}`;
    }
    m.volume = VOLUME_MUSICA; // também restaura o volume se uma música nova entrar no meio de um fade
    tentarMusica();
  }
  function tocarSfx(arq) {
    if (!arq || E.mudo) return;
    const a = new Audio(`${BASE_STATIC}audio/${encodeURIComponent(arq)}`);
    a.volume = 0.7;
    a.play().catch(() => {});
  }
  function aplicarMudo() {
    ui.musica.muted = E.mudo;
    ui.mudo.textContent = E.mudo ? "Som: desligado" : "Som: ligado";
    ui.mudo.setAttribute("aria-pressed", String(E.mudo));
  }

  /* ---------------- interface ---------------- */
  function limparCaixa() {
    clearInterval(E.timer);
    ui.texto.textContent = "";
    ui.caixa.hidden = true;
    ui.seta.hidden = true;
    ui.escolhas.hidden = true;
    ui.escolhas.replaceChildren();
  }

  function erro(msg) {
    clearInterval(E.timer);
    E.modo = "fim";
    ui.msg.textContent = `${msg} Recarregue a página ou volte ao menu.`;
    ui.msg.hidden = false;
  }

  function aguardarCarregado() {
    return new Promise((ok) => {
      if (document.body.classList.contains("carregado")) return ok();
      const obs = new MutationObserver(() => {
        if (document.body.classList.contains("carregado")) { obs.disconnect(); ok(); }
      });
      obs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    });
  }

  function cartelaTemporaria(parte, titulo) {
    return new Promise((ok) => {
      ui.cartelaParte.textContent = parte || "";
      ui.cartelaTitulo.textContent = titulo || "";
      ui.cartelaLink.hidden = true;
      ui.cartela.hidden = false;
      const t = setTimeout(encerrar, reduzMovimento ? 800 : 2800);
      ui.cartela.addEventListener("click", encerrar);
      function encerrar() {
        clearTimeout(t);
        ui.cartela.removeEventListener("click", encerrar);
        ui.cartela.hidden = true;
        ok();
      }
    });
  }

  function mostrarFim() {
    E.modo = "fim";
    apagarSave();
    ui.cartelaParte.textContent = "Fim";
    ui.cartelaTitulo.textContent = "Uma Lágrima de Mulher";
    ui.cartelaLink.hidden = false;
    ui.cartela.hidden = false;
  }

  /* ---------------- texto ---------------- */
  function mostrarLinha(p) {
    clearInterval(E.timer);
    ui.escolhas.hidden = true;
    ui.escolhas.replaceChildren();
    ui.caixa.dataset.tipo = p.t;
    ui.nome.textContent = p.t === "fala" ? p.quem : "";
    ui.nome.hidden = p.t !== "fala";
    ui.caixa.hidden = false;
    ui.seta.hidden = true;
    const letras = Array.from(p.txt);
    ui.texto.textContent = "";
    if (reduzMovimento) { ui.texto.textContent = p.txt; return concluirDigitacao(p.txt); }
    E.modo = "digitando";
    let n = 0;
    E.timer = setInterval(() => {
      n += 1;
      ui.texto.textContent = letras.slice(0, n).join("");
      if (n >= letras.length) concluirDigitacao(p.txt);
    }, MS_POR_LETRA);
    E.textoAtual = p.txt;
  }
  function concluirDigitacao(txt) {
    clearInterval(E.timer);
    ui.texto.textContent = txt !== undefined ? txt : E.textoAtual;
    ui.seta.hidden = false;
    E.modo = "aguardando";
  }

  function mostrarEscolhas(p) {
    clearInterval(E.timer);
    E.modo = "escolha";
    ui.seta.hidden = true;
    if (p.pergunta) {
      ui.caixa.dataset.tipo = "narra";
      ui.nome.hidden = true;
      ui.texto.textContent = p.pergunta;
      ui.caixa.hidden = false;
    } else if (!ui.texto.textContent) {
      ui.caixa.hidden = true;
    }
    ui.escolhas.replaceChildren(...p.opcoes.map((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opcao";
      b.textContent = o.txt;
      b.addEventListener("click", () => escolher(o));
      return b;
    }));
    ui.escolhas.hidden = false;
    ui.escolhas.firstElementChild.focus({ preventScroll: true });
  }

  function escolher(o) {
    if (E.modo !== "escolha") return;
    for (const [k, v] of Object.entries(o.soma || {})) E.flags[k] = (E.flags[k] || 0) + v;
    ui.escolhas.hidden = true;
    ui.escolhas.replaceChildren();
    E.modo = "bloqueado";
    if (o.vai) { if (!saltar(o.vai)) return; } else { E.i += 1; }
    executar();
  }

  /* ---------------- fluxo ---------------- */
  function saltar(rotulo) {
    if (!(rotulo in E.rotulos)) { erro(`Rótulo inexistente: "${rotulo}".`); return false; }
    E.i = E.rotulos[rotulo];
    return true;
  }

  function condicao(se) {
    if (!se) return true;
    const v = E.flags[se.chave] || 0;
    if ("min" in se && v < se.min) return false;
    if ("max" in se && v > se.max) return false;
    if ("igual" in se && v !== se.igual) return false;
    return true;
  }

  // Executa passos "invisíveis" até parar em um que espera o jogador (fala/narra/escolha) ou terminar.
  function executar() {
    for (let guarda = 0; guarda < 5000; guarda++) {
      const p = E.passos[E.i];
      if (!p) return fimDoCapitulo();
      switch (p.t) {
        case "cenario": E.vis.cenario = p.nome || null; aplicarVisual(); break;
        case "sprite": E.vis.sprite = p.p ? { p: p.p, pos: p.pos } : null; aplicarVisual(); break;
        case "musica":
          E.vis.musica = p.arq || null; // salvo já como "sem música": se recarregar durante o fade, volta em silêncio
          if (!p.arq && Number(p.fade) > 0) sumirMusica(Number(p.fade)); else aplicarVisual();
          break;
        case "sfx": tocarSfx(p.arq); break;
        case "flag": Object.assign(E.flags, p.set); break;
        case "ir":
          if (condicao(p.se)) { if (!saltar(p.vai)) return; continue; }
          break;
        case "narra":
        case "fala":
          if (p.t === "fala" && "p" in p) { E.vis.sprite = p.p ? { p: p.p, pos: p.pos } : null; aplicarVisual(); }
          mostrarLinha(p);
          salvar();
          return;
        case "escolha":
          mostrarEscolhas(p);
          salvar();
          return;
        case "fim": return fimDoCapitulo();
        default: console.warn("Passo desconhecido ignorado:", p);
      }
      E.i += 1;
    }
    erro(`Laço infinito no capítulo ${E.cap.id}.`);
  }

  function fimDoCapitulo() {
    const prox = E.cap.proximo;
    if (prox === null || prox === undefined) return mostrarFim();
    carregarCapitulo(prox, 0);
  }

  async function carregarCapitulo(id, i) {
    E.modo = "bloqueado";
    let cap;
    try {
      const r = await fetch(BASE_API + id, { headers: { Accept: "application/json" } });
      cap = await r.json();
      if (!r.ok) throw new Error(cap.erro || r.statusText);
    } catch (e) {
      return erro(`Não foi possível carregar o capítulo ${id}: ${e.message}.`);
    }
    E.cap = cap;
    E.passos = cap.passos;
    precarregarSprites(cap.passos);
    E.rotulos = Object.create(null);
    cap.passos.forEach((p, k) => { if (p.r) E.rotulos[p.r] = k; });
    E.i = Number.isInteger(i) && i >= 0 && i < cap.passos.length ? i : 0;

    if (E.i === 0) { E.vis.sprite = null; limparCaixa(); }
    aplicarVisual();
    salvar();
    if (E.i === 0) {
      await aguardarCarregado();
      await cartelaTemporaria(cap.parte, `Capítulo ${cap.id} — ${cap.titulo}`);
    }
    executar();
  }

  function avancar() {
    if (E.modo === "digitando") return concluirDigitacao();
    if (E.modo === "aguardando") { E.i += 1; executar(); }
  }

  /* ---------------- eventos ---------------- */
  RAIZ.addEventListener("click", (e) => { if (!e.target.closest("button, a")) avancar(); });
  addEventListener("keydown", (e) => {
    if (e.target instanceof Element && e.target.closest("button, a")) return;
    if (E.modo === "escolha" && /^[1-5]$/.test(e.key)) {
      const b = ui.escolhas.children[Number(e.key) - 1];
      if (b) b.click();
      return;
    }
    if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); avancar(); }
  });
  addEventListener("pointerdown", tentarMusica); // autoplay: tenta de novo no primeiro toque

  ui.mudo.addEventListener("click", (e) => {
    E.mudo = !E.mudo;
    try { localStorage.setItem(CHAVE_MUDO, E.mudo ? "1" : "0"); } catch (_) {}
    aplicarMudo();
    e.currentTarget.blur();
  });
  ui.novo.addEventListener("click", (e) => {
    e.currentTarget.blur();
    if (confirm("Recomeçar do início? O progresso salvo será apagado.")) location.href = `${location.pathname}?novo=1`;
  });

  /* ---------------- início ---------------- */
  try { E.mudo = localStorage.getItem(CHAVE_MUDO) === "1"; } catch (_) {}
  aplicarMudo();

  if (new URLSearchParams(location.search).has("novo")) {
    apagarSave();
    history.replaceState(null, "", location.pathname);
  }
  const save = lerSave();
  if (save) {
    E.flags = save.flags && typeof save.flags === "object" ? save.flags : {};
    E.vis = { ...visualVazio(), ...(save.vis || {}) };
    carregarCapitulo(save.cap, save.i);
  } else {
    carregarCapitulo(PRIMEIRO_CAPITULO, 0);
  }
})();