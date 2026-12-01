"""Lo que la API entrega al mapa. Lee archivos ya descargados: no pide nada a internet."""

import datetime as dt
import re

from radar import config
from radar.comun.archivos import leer_json
from radar.monitoreo import vocabulario as vo

NIVELES = {2: "amarillo", 3: "naranja", 4: "rojo"}
ORDEN = {nombre: n for n, nombre in NIVELES.items()}
CLAVE = re.compile(r"[a-z0-9-]+_\d{4}-\d{2}-\d{2}")


def datos():
    guardado = leer_json(config.ARCHIVO_MONITOREO)
    if not guardado:
        return {"disponible": False}
    ahora = dt.datetime.now(config.LIMA).strftime("%Y-%m-%dT%H:%M:%S")
    return {"disponible": True, "ahora": ahora, "macroregiones": vo.macroregiones(), **guardado}


def ruta_zona(clave):
    """Ruta del archivo de zona, o None si la clave no es válida o no existe."""
    if not CLAVE.fullmatch(clave):
        return None
    ruta = config.DIR_ZONAS / f"{clave}.json"
    return ruta if ruta.is_file() else None


def avisos_de_hoy(fecha, macroregion):
    """Avisos que tocan algún distrito de la macro-región en la fecha (hoy o un día siguiente), con su nivel más alto.

    None si la fecha ya pasó o si el mapa no se actualizó hoy ni ayer: quien llama usa entonces su propio corpus."""
    departamentos = {d for d, m in vo.macroregiones().items() if m == macroregion}
    return _avisos_en(fecha, departamentos)


def avisos_del_departamento(fecha, departamento):
    """Lo mismo que avisos_de_hoy, para un solo departamento."""
    return _avisos_en(fecha, {departamento})


def avisos_del_pais(fecha):
    """Lo mismo que avisos_de_hoy, para todo el país (cada aviso con su nivel más alto)."""
    return _avisos_en(fecha, {x[0] for x in vo.distritos()})


def _avisos_en(fecha, departamentos):
    ahora = dt.datetime.now(config.LIMA)
    guardado = leer_json(config.ARCHIVO_MONITOREO)
    hoy = ahora.date().isoformat()
    if not guardado or fecha < hoy:
        return None
    ayer = (ahora.date() - dt.timedelta(days=1)).isoformat()
    al_dia = all(guardado["fuentes"].get(f, {}).get("ok", "")[:10] >= ayer for f in ("avisos", "zonas"))
    if not al_dia:
        return None
    indices = [i for i, x in enumerate(vo.distritos()) if x[0] in departamentos]
    momento, salida = ahora.strftime("%Y-%m-%dT%H:%M:%S"), []
    for a in guardado["avisos"]:
        zona = guardado["zonas"].get(str(a["numero"]), {}).get(fecha)
        if not zona or zona["fin"] < momento:
            continue
        nivel = max((int(zona["distritos"][i]) for i in indices), default=0)
        if nivel:
            salida.append({"numero": a["numero"], "titulo": a["titulo"].capitalize(), "tipo": a["peligro"],
                           "nivel": NIVELES[nivel], "vigente": zona["inicio"] <= momento,
                           "inicio": a["inicio"][:16], "fin": a["fin"][:16], "url": a["url"]})  # fmt: skip
    return sorted(salida, key=lambda x: -ORDEN[x["nivel"]])
