"""Carregamento e validação dos capítulos (data/capitulos/capNN.json).

Uso na linha de comando (rode SEMPRE depois de editar um capítulo):
    python capitulos.py                      -> valida todos os capNN.json
    python capitulos.py caminho/arquivo.json -> valida arquivos específicos
"""
import json
import re
import sys
from pathlib import Path

PASTA = Path(__file__).resolve().parent / "data" / "capitulos"
PADRAO = re.compile(r"^cap(\d{2,3})\.json$")

# tipo de passo -> campos obrigatórios
CAMPOS = {
    "cenario": ("nome",),
    "sprite": (),    # sem "p" remove o sprite da tela
    "musica": (),    # sem "arq" para a música; com "fade" (segundos) ela some aos poucos
    "sfx": ("arq",),
    "narra": ("txt",),
    "fala": ("quem", "txt"),
    "escolha": ("opcoes",),
    "flag": ("set",),
    "ir": ("vai",),
    "fim": (),
}
BLOQUEIA = {"narra", "fala", "escolha", "fim"}  # passos que esperam o jogador


class CapituloInvalido(Exception):
    def __init__(self, erros):
        super().__init__("; ".join(erros))
        self.erros = erros


def caminho(cid):
    return PASTA / f"cap{cid:02d}.json"


def _inteiro(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _texto(v):
    return isinstance(v, str) and v.strip() != ""


def _sucessores(passos, rot, k):
    p = passos[k]
    t = p["t"]
    if t == "fim":
        return []
    if t == "ir":
        return [rot[p["vai"]]] + ([k + 1] if p.get("se") else [])
    if t == "escolha":
        return [rot[o["vai"]] if o.get("vai") else k + 1 for o in p["opcoes"]]
    return [k + 1]


def _ciclo_sem_pausa(passos, rot):
    estado = {}  # 1 = visitando, 2 = concluído

    def visita(k):
        if k >= len(passos) or passos[k]["t"] in BLOQUEIA:
            return False
        if estado.get(k) == 1:
            return True
        if estado.get(k) == 2:
            return False
        estado[k] = 1
        achou = any(visita(s) for s in _sucessores(passos, rot, k))
        estado[k] = 2
        return achou

    return any(visita(k) for k in range(len(passos)))


def validar(cap, cid=None):
    """Retorna (erros, avisos). Só os erros impedem o capítulo de carregar."""
    erros, avisos = [], []
    if not isinstance(cap, dict):
        return ["O arquivo precisa conter um objeto JSON."], avisos

    if not _inteiro(cap.get("id")):
        erros.append('"id" deve ser um número inteiro.')
    elif cid is not None and cap["id"] != cid:
        erros.append(f'"id" ({cap["id"]}) difere do número no nome do arquivo ({cid}).')
    for campo in ("parte", "titulo"):
        if not _texto(cap.get(campo)):
            erros.append(f'"{campo}" deve ser um texto não vazio.')
    prox = cap.get("proximo")
    if prox is not None and not _inteiro(prox):
        erros.append('"proximo" deve ser um número inteiro ou null.')

    passos = cap.get("passos")
    if not isinstance(passos, list) or not passos:
        return erros + ['"passos" deve ser uma lista não vazia.'], avisos
    if not all(isinstance(p, dict) for p in passos):
        return erros + ["Todo passo deve ser um objeto {...}."], avisos

    rot = {}  # rótulo -> índice (0-based)
    for n, p in enumerate(passos, 1):
        if "r" in p:
            if not _texto(p["r"]):
                erros.append(f'Passo {n}: "r" deve ser um texto não vazio.')
            elif p["r"] in rot:
                erros.append(f'Passo {n}: rótulo duplicado "{p["r"]}".')
            else:
                rot[p["r"]] = n - 1

    def checar_destino(n, nome):
        if nome not in rot:
            erros.append(f'Passo {n}: rótulo inexistente "{nome}".')

    def checar_numeros(n, d, campo):
        if not isinstance(d, dict) or not all(
            isinstance(k, str) and isinstance(v, (int, float)) and not isinstance(v, bool)
            for k, v in d.items()
        ):
            erros.append(f'Passo {n}: "{campo}" deve ser {{"nome": número}}.')

    alvos_de_escolha = set()
    for n, p in enumerate(passos, 1):
        t = p.get("t")
        if t not in CAMPOS:
            erros.append(f'Passo {n}: tipo "t" inválido ({t!r}). Use: {", ".join(CAMPOS)}.')
            continue
        for campo in CAMPOS[t]:
            if campo not in p:
                erros.append(f'Passo {n} ({t}): falta o campo "{campo}".')
        if t in ("narra", "fala") and not _texto(p.get("txt")):
            erros.append(f'Passo {n} ({t}): "txt" deve ser um texto não vazio.')
        if t == "fala" and not _texto(p.get("quem")):
            erros.append(f'Passo {n} (fala): "quem" deve ser um texto não vazio.')
        if t == "fala" and "p" in p and not isinstance(p["p"], str):
            erros.append(f'Passo {n} (fala): "p" deve ser texto.')
        if t == "musica" and "fade" in p:
            f = p["fade"]
            if isinstance(f, bool) or not isinstance(f, (int, float)) or not 0 < f <= 120:
                erros.append(f'Passo {n} (musica): "fade" deve ser um número de segundos maior que 0 (máx. 120).')
            elif p.get("arq"):
                erros.append(f'Passo {n} (musica): "fade" só vale para parar a música; tire o "arq".')
        if t == "flag" and "set" in p:
            if not isinstance(p["set"], dict):
                erros.append(f'Passo {n} (flag): "set" deve ser um objeto.')
        if t == "ir":
            if "vai" in p:
                checar_destino(n, p["vai"])
            se = p.get("se")
            if se is not None:
                if not isinstance(se, dict) or not _texto(se.get("chave")) or not (
                    {"min", "max", "igual"} & set(se)
                ):
                    erros.append(f'Passo {n} (ir): "se" deve ter "chave" e ao menos um de min/max/igual.')
        if t == "escolha" and "opcoes" in p:
            ops = p["opcoes"]
            if not isinstance(ops, list) or not 1 <= len(ops) <= 5:
                erros.append(f'Passo {n} (escolha): "opcoes" deve ter de 1 a 5 itens.')
            else:
                for o in ops:
                    if not isinstance(o, dict) or not _texto(o.get("txt")):
                        erros.append(f'Passo {n} (escolha): toda opção precisa de "txt".')
                        continue
                    if o.get("vai") is not None:
                        checar_destino(n, o["vai"])
                        alvos_de_escolha.add(o["vai"])
                    if "soma" in o:
                        checar_numeros(n, o["soma"], "soma")

    if passos[-1].get("t") != "fim":
        erros.append('O último passo do capítulo deve ser {"t": "fim"}.')

    if erros:
        return erros, avisos

    # --- análise de fluxo (só com a estrutura válida) ---
    if _ciclo_sem_pausa(passos, rot):
        erros.append("Há um laço infinito de passos sem fala/narração/escolha (ex.: 'ir' que volta a si mesmo).")
        return erros, avisos

    vistos, fila = set(), [0]
    while fila:
        k = fila.pop()
        if k in vistos or k >= len(passos):
            continue
        vistos.add(k)
        fila.extend(_sucessores(passos, rot, k))
    for k in range(len(passos)):
        if k not in vistos:
            avisos.append(f"Passo {k + 1} nunca é alcançado.")

    for nome in alvos_de_escolha:
        k = rot[nome]
        if k > 0 and passos[k - 1]["t"] not in ("ir", "fim", "escolha"):
            avisos.append(
                f'Rótulo "{nome}" (passo {k + 1}): o passo anterior não termina em "ir"/"fim"; '
                "a ramificação de cima vaza para esta."
            )
    return erros, avisos


def carregar_capitulo(cid):
    arq = caminho(cid)
    if not arq.is_file():
        raise FileNotFoundError(cid)
    try:
        cap = json.loads(arq.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise CapituloInvalido([f"JSON malformado em {arq.name}: linha {e.lineno}, coluna {e.colno} ({e.msg})"]) from e
    erros, _ = validar(cap, cid)
    if erros:
        raise CapituloInvalido(erros)
    return cap


def main(argv):
    if argv:
        arquivos = [Path(a) for a in argv]
    else:
        arquivos = sorted(p for p in PASTA.glob("cap*.json") if PADRAO.match(p.name))
    if not arquivos:
        print("Nenhum capítulo encontrado em", PASTA)
        return 1
    falhou = False
    for arq in arquivos:
        m = PADRAO.match(arq.name)
        try:
            cap = json.loads(arq.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            print(f"✗ {arq.name}: não foi possível ler/interpretar ({e})")
            falhou = True
            continue
        erros, avisos = validar(cap, int(m.group(1)) if m else None)
        prox = cap.get("proximo") if isinstance(cap, dict) else None
        if _inteiro(prox) and not caminho(prox).is_file():
            avisos.append(f"proximo={prox}, mas {caminho(prox).name} ainda não existe.")
        print(f"{'✗' if erros else '✓'} {arq.name}")
        for e in erros:
            print("   ERRO :", e)
        for a in avisos:
            print("   aviso:", a)
        falhou = falhou or bool(erros)
    return 1 if falhou else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))