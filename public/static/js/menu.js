(() => {
  const raiz = document.documentElement;
  const semMouse = matchMedia("(pointer: coarse)").matches;
  const reduzMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduzMovimento) return;

  const alvo = { x: 0, y: 0 };   
  const atual = { x: 0, y: 0 };

  addEventListener("pointermove", (e) => {
    alvo.x = (e.clientX / innerWidth) * 2 - 1;
    alvo.y = (e.clientY / innerHeight) * 2 - 1;
  });

  function quadro(t) {
    if (semMouse) { 
      alvo.x = Math.sin(t / 4000) * 0.6;
      alvo.y = Math.cos(t / 5200) * 0.4;
    }
    atual.x += (alvo.x - atual.x) * 0.06;
    atual.y += (alvo.y - atual.y) * 0.06;
    raiz.style.setProperty("--mx", atual.x.toFixed(4));
    raiz.style.setProperty("--my", atual.y.toFixed(4));
    raiz.style.setProperty("--px", ((atual.x + 1) * 50).toFixed(2) + "%");
    raiz.style.setProperty("--py", ((atual.y + 1) * 50).toFixed(2) + "%");
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);
})();


(() => {
  const musica = document.getElementById("musica-menu");
  const efeitoCursor = document.getElementById("sfx-menucursor");
  const botaoJogar = document.querySelector(".btn-jogar");

  if (musica) {
    musica.volume = 0.35;

    let musicaIniciada = false;
    const tentarIniciarMusica = () => {
      if (musicaIniciada) return;

      const reproducao = musica.play();
      if (reproducao && typeof reproducao.then === "function") {
        reproducao.then(() => {
          musicaIniciada = true;
          document.removeEventListener("pointerdown", tentarIniciarMusica);
          document.removeEventListener("keydown", tentarIniciarMusica);
        }).catch(() => {
        });
      }
    };

    document.addEventListener("pointerdown", tentarIniciarMusica);
    document.addEventListener("keydown", tentarIniciarMusica);

    const iniciarQuandoMenuAparecer = () => {
      if (document.body.classList.contains("carregado")) {
        tentarIniciarMusica();
        return;
      }

      const observador = new MutationObserver(() => {
        if (document.body.classList.contains("carregado")) {
          observador.disconnect();
          tentarIniciarMusica();
        }
      });
      observador.observe(document.body, {
        attributes: true,
        attributeFilter: ["class"]
      });
    };

    iniciarQuandoMenuAparecer();
  }

  if (efeitoCursor && botaoJogar) {
    efeitoCursor.volume = 0.7;

    const tocarEfeito = () => {
      efeitoCursor.currentTime = 0;
      const reproducao = efeitoCursor.play();
      if (reproducao && typeof reproducao.catch === "function") {
        reproducao.catch(() => {
        });
      }
    };

    botaoJogar.addEventListener("pointerenter", (evento) => {
      if (evento.pointerType === "mouse" || evento.pointerType === "pen") {
        tocarEfeito();
      }
    });
    botaoJogar.addEventListener("focus", tocarEfeito);
  }
})();
