# CONTINUAR.md — Uma Lágrima de Mulher (visual novel)

> Leia este arquivo inteiro antes de mexer em qualquer coisa. Ele é o ponto de retomada do projeto.
> Última atualização: 25/11/2026 · Estado: **motor pronto + Capítulo 1 jogável + Capítulo 2 provisório**.

## 1. Como rodar

```bash
cd lagrima2
pip install -r requirements.txt
python capitulos.py          # valida todos os capítulos (rode SEMPRE depois de editar)
python app.py                # http://127.0.0.1:5000
node tests/sim_cap01.js      # (opcional) simula o motor em todos os ramos do cap. 1
```

## 2. Estrutura

```
app.py                   rotas: / (menu), /jogar (jogo), /api/capitulos/<id> (JSON validado)
capitulos.py             carrega e VALIDA capítulos; também é um CLI de validação
data/capitulos/
  cap01.json             Cap. 1 completo      cap02.json  provisório (substituir)
  _modelo.json           modelo com todos os tipos de passo (copie para criar capítulos)
templates/               base.html, _loader.html, Menu.html (menu), jogo.html (tela do jogo)
static/js/engine.js      MOTOR da visual novel (não contém história)
static/js/base.js|menu.js  loader e menu (já existiam)
static/css/jogo.css      visual da tela do jogo (paleta herdada de base.css)
static/img/cenarios/     <nome>.webp opcional (16:9)      static/img/personagens/  <id>.webp opcional
static/audio/            musica-menu.mp3 e menucursor.mp3 (AINDA FALTAM) + músicas/sfx dos capítulos
tests/sim_cap01.js       teste do motor com DOM falso (Node)
```

Princípio: **história = JSON, código = motor.** Para escrever capítulos você só edita `data/capitulos/*.json`.
Progresso fica no navegador (`localStorage`, chave `lagrima:save:v1`); não há banco de dados.

## 3. Formato do capítulo

```json
{ "id": 3, "parte": "Parte I", "titulo": "...", "proximo": 4,
  "passos": [ ... ] }
```
`id` = número do arquivo (`cap03.json`). `proximo` = id do próximo capítulo, ou `null` no último.
Todo capítulo **termina com** `{"t":"fim"}`. Qualquer passo pode ter `"r":"nome"` (rótulo, destino de saltos).

| `t` | campos | efeito |
|---|---|---|
| `cenario` | `nome` | troca o fundo (`static/img/cenarios/<nome>.webp`; sem imagem usa degradê do `jogo.css`) |
| `sprite` | `p`, `pos` (`esq`/`centro`/`dir`) | mostra personagem; sem `p` remove |
| `musica` | `arq` | toca `static/audio/<arq>` em loop; sem `arq` para |
| `sfx` | `arq` | efeito sonoro único |
| `narra` | `txt` | narração (itálico, sem nome) |
| `fala` | `quem`, `txt`, opcional `p`,`pos` | fala; `p` já troca o sprite |
| `escolha` | `opcoes:[{txt, vai?, soma?}]`, opcional `pergunta` | 1–5 botões; `vai`=rótulo, `soma`={"flag":+n} |
| `flag` | `set` | atribui valores às flags |
| `ir` | `vai`, opcional `se:{chave,min/max/igual}` | salto (condicional se tiver `se`) |
| `fim` | — | fim do capítulo → abre `proximo` |

**Regras que evitam bugs de ramificação**
1. Cada ramo de uma `escolha` termina com `{"t":"ir","vai":"uniao"}` — senão ele "vaza" para o ramo de baixo (o validador avisa).
2. Rótulos únicos. Arquivo de áudio/imagem ausente **não** quebra o jogo (apenas fica mudo/sem imagem).
3. Textos curtos (≤ ~220 caracteres por passo) cabem bem na caixa. `\n` quebra linha.

## 4. Como criar o próximo capítulo (receita)

1. `copy data\capitulos\_modelo.json data\capitulos\cap03.json` (ou `cp`), ajuste `id`, `parte`, `titulo`, `proximo`.
2. Escreva os `passos`. Ajuste o `proximo` do capítulo anterior (o cap. 2 provisório tem `proximo: null`).
3. `python capitulos.py` → deve mostrar ✓ sem ERRO (avisos: leia e decida).
4. Jogue: abra `/jogar?novo=1` (reinicia) e teste todos os ramos. Para pular direto, edite o `save` no DevTools ou use o cap. desejado como primeiro (`PRIMEIRO_CAPITULO` em `engine.js`) só em desenvolvimento.
5. Cenário/sprite novo: adicione o `.webp` na pasta certa **e**, se quiser degradê de reserva, uma linha `.palco[data-cenario="nome"]` em `jogo.css`.

## 5. Roteiro dos capítulos (adaptação)

Fonte do enredo: resumo acadêmico (Carvalho, *A fenomenologia do trágico no folhetim "Uma lágrima de mulher"*, filologia.org.br/ixcnlf/6/04.htm). **Não li o texto integral**: detalhes marcados com (?) precisam ser conferidos no livro (domínio público — Aluísio Azevedo, 1879/1880). Os textos dos capítulos são redação própria, não citações.

Personagens: **Miguel** (músico pobre, órfão, rabeca; o pai, Teodoro Rizio, morreu preso, acusado de assassino) · **Rosalina** (filha de Maffei) · **Maffei** (pescador de Lipari que enriquece; chama Miguel de *lazzarone*) · **Ângela** (ama, muito religiosa) · **Sombra da Noite** (velho pescador temido como feiticeiro, amigo de Maffei).

| # | Parte | Título provisório | Conteúdo | Estado |
|---|---|---|---|---|
| 1 | I (1836) | A Casinha Branca | Lipari; Maffei parte p/ Nápoles; Miguel conhece Rosalina e Ângela | ✅ pronto |
| 2 | I | A Casa Aberta | Presença de Miguel vira costume; noites lendo contos fantásticos com Ângela; amor nasce; passam-se ~2 anos | ⬜ provisório |
| 3 | I | O Retorno de Maffei | Volta rico e ambicioso; Rosalina conta do namorado; ele proíbe, humilha Miguel, oferece dinheiro p/ afastá-lo (Miguel recusa) e anuncia mudança p/ Nápoles | ⬜ |
| 4 | I | A Última Noite | Encontro de despedida; lanterna vermelha de Maffei (com machadinha); Miguel sobe a colina com Rosalina nos braços ("calvário") | ⬜ |
| 5 | I | O Penhasco | Luta no penhasco, tempestade; Miguel cai no mar; Maffei leva a família | ⬜ |
| 6 | II | Nápoles | Anos depois; Rosalina vaidosa e dissimulada; mansão sobre ruínas de convento (maldição); pesadelos de Maffei | ⬜ |
| 7 | II | O Náufrago | Como Miguel sobreviveu; vira preceptor/professor de música de uma família; o "incêndio" citado no texto (?) | ⬜ |
| 8 | II | Sombra da Noite | Miguel volta à casinha branca; encontra Sombra da Noite, que dá notícias; decide ir a Nápoles | ⬜ |
| 9 | III | O Reencontro | Bilhete a Rosalina; ela finge amar, diz que não pode desobedecer ao pai | ⬜ |
| 10 | III | A Vingança | Miguel mata Maffei acreditando ser o único obstáculo | ⬜ |
| 11 | III | A Lágrima | Rosalina noiva de um visconde; mente que tomou veneno; Miguel morre de dor; ela chora pela 1ª vez | ⬜ |

**Decisão de design (confirme):** o destino é trágico e canônico. As escolhas alteram flags de tom (`afeto`, `orgulho`; criar outras, ex. `piedade`), que mudam falas, o monólogo do cap. 10 e o fecho do cap. 11 via `ir` com `se`. Sugestão opcional: um final alternativo desbloqueado por `afeto` alto (decisão criativa sua).
Conteúdo sensível a tratar com cuidado literário: violência (cap. 5 e 10) e morte por desgosto (cap. 11).

## 6. Decisões técnicas (e por quê)

- **Saves em `localStorage`** (não Flask session/DB): jogo pequeno, sem login; funciona offline e sobrevive a reiniciar o servidor. Salva a cada fala/escolha: capítulo, índice do passo, flags **e estado visual** (cenário/sprite/música — sem isso, retomar no meio mostraria tela vazia).
- **Validação no servidor** (`capitulos.py`): erro de JSON/rótulo/laço infinito aparece como mensagem clara em vez de tela travada.
- **`Menu.html` com M maiúsculo** foi mantido (funciona; no Linux o nome tem que bater exatamente). Se renomear, mude também `app.py`.
- `app.py` agora lê `FLASK_DEBUG` (padrão `1`). Em produção: `FLASK_DEBUG=0`, `SECRET_KEY` real e `gunicorn app:app`.

## 7. Pendências (ordem sugerida)

1. **Áudios do menu** ainda ausentes: `musica-menu.mp3`, `menucursor.mp3` (ver `static/audio/LEIA-ME.txt`).
2. Escrever caps. 2→11 (seção 4). Conferir (?) no livro.
3. Arte: cenários (`lipari-dia`, `rochedo-entardecer`, `casinha-noite`, + novos) e sprites (`miguel`, `rosalina`, `maffei`, `angela`). Use o Claude Design com a paleta de `base.css` (vinho `#4a0b17`, ouro `#d9b66a`, creme `#f5ead2`, noite `#0b0305`), cenários 1920×1080 e sprites com fundo transparente ~900×1400, `.webp`.
4. Melhorias do motor (todas opcionais): transição suave entre cenários; vários sprites ao mesmo tempo; histórico de falas; "pular lidas"; tela de saves/slots; galeria/finais.
5. Loader de 3,6 s toca toda vez que se abre `/jogar` (`duracaoMinima` em `base.js`); considerar versão curta após a 1ª visita.
6. Fontes vêm do Google Fonts (Cormorant Garamond 500; itálico 500/600). Sem internet cai em Georgia; para publicar, hospedar localmente.
7. Menu: botão "Continuar/Novo jogo" (hoje "Jogar" retoma automaticamente; recomeçar = botão *Recomeçar* no jogo ou `/jogar?novo=1`).

## 8. Prompt para retomar em outra conversa

> Estou desenvolvendo a visual novel "Uma Lágrima de Mulher" (Flask + HTML/CSS/JS). Anexei o projeto (zip) com o `CONTINUAR.md`. Leia-o, rode `python capitulos.py` e continue do **Capítulo 2**, mantendo o formato JSON, validando cada capítulo e seguindo o roteiro da seção 5.
