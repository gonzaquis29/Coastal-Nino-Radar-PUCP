"""Mantiene al día los datos del mapa mientras la app está abierta.

La API sigue sin pedir nada a internet: este hilo lanza `python -m radar.monitoreo.actualizar` como proceso aparte
(con su candado, robots.txt y ritmo) y la API solo lee los archivos que ese proceso deja.
"""

import datetime as dt
import logging
import subprocess
import sys
import threading
import time

from radar import config
from radar.comun.archivos import leer_json

log = logging.getLogger(__name__)
REVISAR_CADA = 60  # segundos
TOPE_DESCARGA = 600


def vencido(guardado, ahora, minutos=config.MINUTOS_ACTUALIZAR):
    """Si no hay datos o la última descarga ya tiene más de `minutos`."""
    try:
        ultima = dt.datetime.fromisoformat(guardado["actualizado"]).replace(tzinfo=config.LIMA)
    except (KeyError, TypeError, ValueError):
        return True
    return ahora - ultima >= dt.timedelta(minutes=minutos)


def _descargar():
    r = subprocess.run([sys.executable, "-m", "radar.monitoreo.actualizar"], capture_output=True, text=True,
                       timeout=TOPE_DESCARGA, cwd=config.RAIZ)  # fmt: skip
    if r.returncode:
        log.warning("la actualización de avisos terminó con fallas: %s", (r.stdout or r.stderr).strip()[-500:])
    else:
        log.info("avisos actualizados")


def _ciclo():
    ultimo_intento = None
    while True:
        ahora = dt.datetime.now(config.LIMA)
        espera = dt.timedelta(minutes=config.MINUTOS_ACTUALIZAR)
        # tras una falla no se insiste antes del siguiente turno
        if vencido(leer_json(config.ARCHIVO_MONITOREO), ahora) and (
            ultimo_intento is None or ahora - ultimo_intento >= espera
        ):
            ultimo_intento = ahora
            try:
                _descargar()
            except Exception as e:  # sin internet o proceso colgado: la app sigue con lo último descargado
                log.warning("no se pudo actualizar los avisos: %s", e)
        time.sleep(REVISAR_CADA)


def iniciar():
    threading.Thread(target=_ciclo, daemon=True, name="actualizador").start()
