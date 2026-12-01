"""Actualiza de una vez todo lo que se puede actualizar sin claves ni horas de lectura.

Pasos, en orden: los avisos del Senamhi, INDECI y sismos (`radar.monitoreo.actualizar`); los comunicados del ENFEN,
solo si hay uno nuevo o cambiado (`radar.oficial.corpus --solo enfen`); y las cifras de El estudio
(`radar.app.resumen`). Un paso que falla no detiene a los demás ni borra nada: cada comando conserva lo último que
tenía. Lo que pasó queda en data/processed/app/actualizacion.json (hora, estado y detalle de cada paso).

Las notas de los medios y los videos de YouTube NO entran aquí: necesitan claves y horas de lectura y se corren a mano
(docs/flujo-de-datos.md).

Uso: python -m radar.actualizar [--solo monitoreo|enfen|resumen]
"""

import argparse
import contextlib
import io
import logging
import subprocess
import sys

from radar import config
from radar.comun.archivos import guardar_json, leer_csv, leer_json
from radar.comun.candado import Ocupado, candado
from radar.comun.http import Cliente
from radar.comun.registro import configurar
from radar.comun.texto import ahora

log = logging.getLogger(__name__)
TOPE_S = 1200
OCUPADO = 2  # código con que terminan los comandos cuando otro proceso tiene el candado


def _correr(args):
    """(código de salida, cola de lo que escribió) de `python -m <args>`."""
    r = subprocess.run([sys.executable, "-m", *args], capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=TOPE_S, cwd=config.RAIZ)  # fmt: skip
    return r.returncode, (r.stdout or r.stderr).strip()[-400:]


def _resultado(codigo, salida, bueno):
    if codigo == 0:
        return "ok", bueno
    if codigo == OCUPADO:
        return "ocupado", "otro proceso estaba pidiendo páginas; se intentará en el próximo turno"
    return ("fallas" if codigo == 1 else "error"), salida.splitlines()[-1] if salida else f"código {codigo}"


# ---------------------------------------------------------------- pasos


def paso_monitoreo():
    codigo, salida = _correr(["radar.monitoreo.actualizar"])
    estado, detalle = _resultado(codigo, salida, "avisos, INDECI y sismos al día")
    if estado == "fallas":
        detalle = "alguna fuente falló y conserva su último dato: " + detalle
    return estado, detalle, {}


def _ultimo_numero():
    oficiales = [c for c in leer_csv(config.DIR_OFICIAL / "comunicados.csv") if c["tipo"] == "oficial"]
    return max((int(c["numero"]) for c in oficiales), default=0)


def comunicados_nuevos():
    """Los comunicados del sitio del ENFEN cuyo `lastmod` no coincide con el que ya se descargó."""
    from radar.oficial import enfen

    with candado("radar.actualizar (revisar el ENFEN)"):
        slugs, lastmod, avisos = enfen.documentos(Cliente(hosts_permitidos={config.HOST_ENFEN}))
    if any(a.startswith("sitemap del ENFEN no disponible") for a in avisos):
        raise RuntimeError("no se pudo consultar el sitio del ENFEN")
    estado = leer_json(enfen.DIR / "estado.json", {})
    return [s for s in slugs if lastmod.get(s) and estado.get(s, {}).get("lastmod") != lastmod[s]]


def paso_enfen():
    try:
        nuevos = comunicados_nuevos()
    except Ocupado:
        return "ocupado", "otro proceso estaba pidiendo páginas; se intentará en el próximo turno", {}
    if not nuevos:
        return "sin_cambios", "no hay comunicados nuevos", {"numero": _ultimo_numero()}
    antes = _ultimo_numero()
    codigo, salida = _correr(["radar.oficial.corpus", "--solo", "enfen"])
    estado, detalle = _resultado(codigo, salida, f"{len(nuevos)} comunicados nuevos o cambiados")
    despues = _ultimo_numero()
    if estado == "ok" and despues > antes:
        detalle = f"comunicado nuevo: N.° {despues}"
    return estado, detalle, {"numero": despues}


def paso_resumen():
    from radar.app import resumen

    with contextlib.redirect_stdout(io.StringIO()):
        datos = resumen.escribir()
    con = sum(c["valor"] is not None for c in datos["cifras"])
    return "ok", f"{con} de {len(datos['cifras'])} cifras con datos", {}


PASOS = (
    ("monitoreo", "Avisos del Senamhi, INDECI y sismos", paso_monitoreo),
    ("enfen", "Comunicados del ENFEN", paso_enfen),
    ("resumen", "Cifras de El estudio", paso_resumen),
)


# ---------------------------------------------------------------- registro


def actualizar(solo=None):
    """Corre los pasos y deja el registro; los pasos que no corren conservan su registro anterior."""
    previo = leer_json(config.ARCHIVO_ACTUALIZACION, {}).get("pasos", {})
    pasos = dict(previo)
    inicio = ahora().isoformat(timespec="seconds")
    for clave, nombre, funcion in PASOS:
        if solo not in (None, clave):
            continue
        desde = ahora().isoformat(timespec="seconds")
        try:
            estado, detalle, extra = funcion()
        except Exception as e:  # sin internet o archivo ilegible: se declara y se sigue con el resto
            log.debug("paso %s", clave, exc_info=True)
            estado, detalle, extra = "error", str(e)[:300] or e.__class__.__name__, {}
        hasta = ahora().isoformat(timespec="seconds")
        # «ok» es la última vez que el paso terminó bien: sigue valiendo aunque el siguiente intento falle
        bien = hasta if estado in ("ok", "sin_cambios") else previo.get(clave, {}).get("ok", "")
        pasos[clave] = {"nombre": nombre, "estado": estado, "detalle": detalle, "desde": desde, "hasta": hasta,
                        "ok": bien, **extra}  # fmt: skip
        print(f"{nombre}: {estado}, {detalle}")
    guardar_json(config.ARCHIVO_ACTUALIZACION, {"inicio": inicio, "fin": ahora().isoformat(timespec="seconds"),
                                                "pasos": pasos})  # fmt: skip
    return pasos


def main(argv=None):
    ap = argparse.ArgumentParser(description="Actualiza avisos, comunicados del ENFEN y cifras del estudio.")
    ap.add_argument("--solo", choices=[p[0] for p in PASOS])
    args = ap.parse_args(argv)
    registro = configurar("actualizar")
    pasos = actualizar(args.solo)
    log.info("Registro: %s", registro.relative_to(config.RAIZ))
    return 1 if any(p["estado"] == "error" for p in pasos.values()) else 0


if __name__ == "__main__":
    sys.exit(main())
