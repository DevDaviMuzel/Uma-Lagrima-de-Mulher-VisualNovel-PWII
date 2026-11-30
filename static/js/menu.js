// Fundo que acompanha o cursor (com suavização)
(() => {
  const raiz = document.documentElement;
  const semMouse = matchMedia("(pointer: coarse)").matches;
  const reduzMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduzMovimento) return;

  const alvo = { x: 0, y: 0 };   // -1..1 a partir do centro da tela
  const atual = { x: 0, y: 0 };

  addEventListener("pointermove", (e) => {
    alvo.x = (e.clientX / innerWidth) * 2 - 1;
    alvo.y = (e.clientY / innerHeight) * 2 - 1;
  });

  function quadro(t) {
    if (semMouse) { // celular: o fundo flutua sozinho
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


// Áudio do menu: música ambiente + efeito ao apontar para o botão Jogar.
(() => {
  const musica = document.getElementById("musica-menu");
  const efeitoCursor = document.getElementById("sfx-menucursor");
  const botaoJogar = document.querySelector(".btn-jogar");

  // A música começa quando a tela de carregamento termina.
  // Alguns navegadores bloqueiam autoplay com som até a primeira interação.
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
          // O navegador ainda não autorizou o autoplay; tentaremos após interação.
        });
      }
    };

    // Mantém os eventos disponíveis caso o autoplay inicial seja bloqueado.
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

  // O efeito toca ao entrar com o cursor no botão Jogar.
  // Também toca quando o botão recebe foco pelo teclado.
  if (efeitoCursor && botaoJogar) {
    efeitoCursor.volume = 0.7;

    const tocarEfeito = () => {
      efeitoCursor.currentTime = 0;
      const reproducao = efeitoCursor.play();
      if (reproducao && typeof reproducao.catch === "function") {
        reproducao.catch(() => {
          // Evita erros quando o arquivo ainda não foi adicionado/carregado.
        });
      }
    };

    botaoJogar.addEventListener("pointerenter", (evento) => {
      // Evita disparar o efeito em telas touch, que não possuem hover real.
      if (evento.pointerType === "mouse" || evento.pointerType === "pen") {
        tocarEfeito();
      }
    });
    botaoJogar.addEventListener("focus", tocarEfeito);
  }
})();
