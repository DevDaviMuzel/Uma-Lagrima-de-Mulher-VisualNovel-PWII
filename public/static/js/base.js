// Tela de carregamento: some quando a página carregou E a animação do vinho terminou.
(() => {
  const loader = document.getElementById("carregando");
  if (!loader) return;

  const reduzMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duracaoMinima = reduzMovimento ? 500 : 3600; // ms (combine com as animações do base.css)

  const paginaPronta = new Promise((ok) =>
    document.readyState === "complete" ? ok() : addEventListener("load", ok, { once: true })
  );
  const animacaoTerminou = new Promise((ok) => setTimeout(ok, duracaoMinima));

  Promise.all([paginaPronta, animacaoTerminou]).then(() => {
    document.body.classList.add("carregado");
    loader.addEventListener("transitionend", () => loader.remove(), { once: true });
  });
})();
