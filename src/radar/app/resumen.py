"""Las cifras del estudio, calculadas desde los archivos de resultados. La app no las calcula ni las trae escritas:
solo lee lo que deja este paso. Si falta un archivo, la cifra queda sin valor y se dice con qué comando se genera.

Uso: python -m radar.app.resumen   # escribe data/processed/app/resumen.json
"""

import json
import math
import statistics
import sys

from radar import config
from radar.comun.archivos import leer_csv
from radar.comun.texto import ahora


def archivo():
    return config.DIR_APP / "resumen.json"


def _miles(n):
    return f"{n:,}".replace(",", ".")


def _dia(iso):
    return f"{iso[8:10]}/{iso[5:7]}/{iso[:4]}"


def _comunicados(filas):
    oficiales = [c for c in filas if c["tipo"] == "oficial"]
    ultimo = max(oficiales, key=lambda c: c["fecha_emision"])
    anio = ultimo["fecha_emision"][:4]
    cuantos = sum(c["fecha_emision"].startswith(anio) for c in oficiales)
    return str(cuantos), f"de {anio}; el último es el N.° {ultimo['numero']}, del {_dia(ultimo['fecha_emision'])}"


def _parrafos(filas):
    propios = [p for p in filas if not p["duplicado_de"] and p["texto"].strip()]
    return _miles(len(propios)), "sin contar los repetidos"


def _leidas(filas):
    return _miles(len(filas)), "de los cuatro medios"


def _nino(filas):
    suyas = [n for n in filas if n["sobre_nino"] == "1"]
    fechas = sorted(n["fecha_publicacion"][:10] for n in suyas)
    return _miles(len(suyas)), f"publicadas del {_dia(fechas[0])} al {_dia(fechas[-1])}"


def _comparadas(filas):
    return [n for n in filas if not n["error"]]


def _sin_dato(filas):
    notas = _comparadas(filas)
    sin = sum(n["color"] == "sin_afirmaciones" for n in notas)
    return f"{round(100 * sin / len(notas))} %", f"{_miles(sin)} de {_miles(len(notas))} notas comparadas"


def _reaccion(filas):
    cambios = [float(f["proporcion_nino"]) for f in filas]
    mediana = math.expm1(statistics.median(cambios))
    suben = sum(c > 0 for c in cambios)
    return f"{suben} de {len(cambios)}", f"mediana del cambio: {mediana:+.0%}; es descriptivo".replace("%", " %")


def _fila(filas, prefijo):
    return next(f for f in filas if f["criterio"].startswith(prefijo))


def _videos(filas):
    n = int(_fila(filas, "Y1 ")["valor"])
    return _miles(n), "criterio Y1 de la descarga"


def _modelo(filas):
    orden = _fila(filas, "M1 ")["valor"].replace(".", ",")
    return orden, _fila(filas, "M2 ")["detalle"]


def _cifras():
    """(id, nombre, archivo, comando que lo genera, cálculo)."""
    nlp, modelos = config.DIR_NLP, config.DIR_MODELOS
    notas = config.DIR_NOTICIAS / "notas.csv"
    return (
        ("comunicados", "Comunicados del ENFEN", config.DIR_OFICIAL / "comunicados.csv",
         "python -m radar.oficial.corpus", _comunicados),
        ("parrafos", "Párrafos oficiales que se pueden citar", config.DIR_OFICIAL / "parrafos.csv",
         "python -m radar.oficial.corpus", _parrafos),
        ("leidas", "Notas leídas", notas, "python -m radar.noticias.historico", _leidas),
        ("nino", "Notas sobre El Niño", notas, "python -m radar.noticias.historico", _nino),
        ("sin_dato", "Notas sin un dato comparable con el ENFEN", nlp / "discrepancia-todas-notas.csv",
         "python -m radar.nlp.discrepancia calcular", _sin_dato),
        ("reaccion", "Comunicados seguidos de más notas", config.DIR_ANALITICA / "eventos-por-comunicado.csv",
         "python -m radar.analitica.eventos validar --ronda c", _reaccion),
        ("videos", "Videos de YouTube tras el filtro", config.DIR_YOUTUBE / "validacion.csv",
         "python -m radar.youtube.viabilidad", _videos),
        ("modelo", "Modelo de interacción (Spearman)", modelos / "engagement-validacion.csv",
         "python -m radar.modelos.engagement evaluar", _modelo),
    )  # fmt: skip


def calcular():
    salida, reparto = [], None
    for clave, nombre, ruta, comando, funcion in _cifras():
        valor, detalle = None, ""
        filas = leer_csv(ruta) if ruta.exists() else []
        if filas:
            try:
                valor, detalle = funcion(filas)
                if clave == "sin_dato":
                    notas = _comparadas(filas)
                    reparto = {c: sum(n["color"] == c for n in notas) for c in ("verde", "amarillo", "rojo")}
            except (KeyError, ValueError, StopIteration, ZeroDivisionError, IndexError):
                detalle = "el archivo no tiene el formato esperado"
        salida.append({"id": clave, "nombre": nombre, "valor": valor, "detalle": detalle,
                       "archivo": ruta.relative_to(config.RAIZ).as_posix() if ruta.is_relative_to(config.RAIZ)
                       else ruta.name, "comando": comando})  # fmt: skip
    return {"generado": ahora().isoformat(timespec="seconds"), "cifras": salida, "reparto": reparto}


def leer():
    """Lo último que se generó; vacío si el paso no se ha ejecutado en este equipo."""
    ruta = archivo()
    if not ruta.exists():
        return {"generado": "", "cifras": [], "reparto": None}
    return json.loads(ruta.read_text(encoding="utf-8"))


def escribir():
    """Calcula las cifras y las deja en resumen.json; devuelve lo escrito."""
    datos = calcular()
    ruta = archivo()
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding="utf-8")
    return datos


def main():
    datos = escribir()
    for c in datos["cifras"]:
        print(f"{c['nombre']}: {c['valor'] if c['valor'] is not None else 'sin datos, ejecuta ' + c['comando']}")
    print(f"Escrito en {archivo()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
