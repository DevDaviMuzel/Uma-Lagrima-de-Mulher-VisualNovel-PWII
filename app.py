import os

from flask import Flask, jsonify, render_template

from capitulos import CapituloInvalido, carregar_capitulo

app = Flask(__name__, static_folder="public/static", static_url_path="/static")
# Troque em produção (variável de ambiente SECRET_KEY)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-troque-isto")


@app.route("/")
def menu():
    return render_template("Menu.html")


@app.route("/jogar")
def jogar():
    return render_template("jogo.html")


@app.get("/api/capitulos/<int:cid>")
def api_capitulo(cid):
    """Entrega um capítulo já validado. O progresso fica no navegador (localStorage)."""
    try:
        cap = carregar_capitulo(cid)
    except FileNotFoundError:
        return jsonify(erro=f"Capítulo {cid} não encontrado."), 404
    except CapituloInvalido as e:
        app.logger.error("Capítulo %s inválido: %s", cid, e)
        return jsonify(erro=f"Capítulo {cid} inválido: " + " | ".join(e.erros)), 500
    resp = jsonify(cap)
    resp.headers["Cache-Control"] = "no-store"  # edite o JSON e recarregue
    return resp


if __name__ == "__main__":
    # FLASK_DEBUG=0 desliga o modo de desenvolvimento
    app.run(debug=os.environ.get("FLASK_DEBUG", "1") == "1")
