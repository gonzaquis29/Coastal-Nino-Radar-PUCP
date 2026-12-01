"""Las palabras y expresiones con las que el agente reconoce una pregunta: se editan en config/agente_palabras.csv.

Cada fila es una expresión regular de un grupo; el código las une con «|». Se leen sobre el texto sin tildes.
"""

import functools

from radar import config
from radar.comun.archivos import leer_csv


@functools.cache
def _grupos():
    grupos = {}
    for fila in leer_csv(config.ARCHIVO_PALABRAS_AGENTE):
        grupos.setdefault(fila["grupo"], []).append(fila["patron"])
    return grupos


def alternativas(grupo):
    """Las expresiones del grupo unidas con «|». Si el grupo no está, falla: vacío aceptaría cualquier texto."""
    return "|".join(_grupos()[grupo])
