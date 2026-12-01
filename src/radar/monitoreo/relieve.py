"""Relieve del mapa -> web/public/mapa/relieve.webp. Ya está en el repo: no hace falta correrlo.

Fuente: Terrain Tiles (registro de datos abiertos de AWS; ETOPO1, SRTM y otros). Se sombrea una sola vez y la app lo
sirve como una imagen propia: no pide nada a internet. Pide pillow, que no está en las dependencias.

Uso: python -m radar.monitoreo.relieve           (relieve.webp, pide internet)
     python -m radar.monitoreo.relieve --claro   (relieve-claro.webp para Mi zona, a partir de relieve.webp)
"""

import io
import math

import numpy as np

from radar import config
from radar.comun.archivos import escribir_atomico
from radar.comun.http import Cliente

HOST = "s3.amazonaws.com"
OESTE, SUR, ESTE, NORTE = -92.0, -21.5, -60.0, 3.5  # los mismos de web/src/mapa/geometria.ts
ZOOM = 6
PIXELES_POR_GRADO = 56
CALIDAD = 62
LUZ_AZIMUT, LUZ_ALTURA = math.radians(315), math.radians(42)
MAR_HONDO, MAR_BAJO = np.array([7, 14, 21]), np.array([17, 34, 45])
TIERRA_BAJA, TIERRA_ALTA = np.array([30, 39, 43]), np.array([92, 99, 98])


def _fraccion(lon, lat):
    n = 2**ZOOM
    y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    return (np.asarray(lon) + 180) / 360 * n, y


def elevacion(cliente):
    """Metros sobre el nivel del mar en una rejilla regular de longitud y latitud."""
    from PIL import Image

    x0, y0 = (int(v) for v in _fraccion(OESTE, NORTE))
    x1, y1 = (int(v) for v in _fraccion(ESTE, SUR))
    mosaico = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), dtype=np.float32)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            r = cliente.get(f"https://{HOST}/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png")
            rgb = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGB"), dtype=np.float32)
            metros = rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768
            mosaico[(y - y0) * 256 : (y - y0 + 1) * 256, (x - x0) * 256 : (x - x0 + 1) * 256] = metros
    lon = np.linspace(OESTE, ESTE, round((ESTE - OESTE) * PIXELES_POR_GRADO))
    lat = np.linspace(NORTE, SUR, round((NORTE - SUR) * PIXELES_POR_GRADO))
    fx, fy = _fraccion(lon, 0)[0], _fraccion(0, lat)[1]
    ix = np.clip(((fx - x0) * 256).astype(int), 0, mosaico.shape[1] - 1)
    iy = np.clip(((fy - y0) * 256).astype(int), 0, mosaico.shape[0] - 1)
    return mosaico[np.ix_(iy, ix)]


def sombreado(metros):
    """Luz del noroeste, de 0 a 1; en el mar la pendiente cuenta menos."""
    celda = 111_000 / PIXELES_POR_GRADO
    exageracion = np.where(metros >= 0, 7.0, 4.0)
    dy, dx = np.gradient(metros)
    pendiente = np.arctan(exageracion * np.hypot(dx, dy) / celda)
    orientacion = np.arctan2(-dx, dy)
    azimut = -LUZ_AZIMUT + math.pi / 2
    luz = math.sin(LUZ_ALTURA) * np.cos(pendiente) + math.cos(LUZ_ALTURA) * np.sin(pendiente) * np.cos(
        azimut - math.pi / 2 - orientacion
    )
    return np.clip(luz, 0, 1)


def pintar(metros):
    luz = sombreado(metros)[..., None]
    tierra = metros >= 0
    alto = np.clip(metros / 4800, 0, 1)[..., None] ** 0.8
    hondo = np.clip(-metros / 5500, 0, 1)[..., None] ** 0.6
    color = np.where(
        tierra[..., None],
        TIERRA_BAJA + (TIERRA_ALTA - TIERRA_BAJA) * alto,
        MAR_BAJO + (MAR_HONDO - MAR_BAJO) * hondo,
    )
    plano = math.sin(LUZ_ALTURA)
    return np.clip(color * (1 + (luz / plano - 1) * np.where(tierra, 0.85, 0.45)[..., None]), 0, 255).astype(np.uint8)


def claro():
    """Solo las sombras del terreno, sobre blanco: lo que usa Mi zona bajo las zonas de los avisos."""
    from PIL import Image, ImageFilter

    carpeta = config.DIR_WEB / "public" / "mapa"
    gris = Image.open(carpeta / "relieve.webp").convert("L")
    sombra = np.asarray(gris, dtype=float) - np.asarray(gris.filter(ImageFilter.GaussianBlur(5)), dtype=float)
    salida = io.BytesIO()
    Image.fromarray(np.clip(244 + sombra * 3.2, 150, 255).astype("uint8")).save(salida, "WEBP", quality=82)
    escribir_atomico(carpeta / "relieve-claro.webp", salida.getvalue())


def main():
    import sys

    from PIL import Image

    if "--claro" in sys.argv:
        claro()
        return

    salida = io.BytesIO()
    Image.fromarray(pintar(elevacion(Cliente((HOST,))))).save(salida, "WEBP", quality=CALIDAD, method=6)
    escribir_atomico(config.DIR_WEB / "public" / "mapa" / "relieve.webp", salida.getvalue())


if __name__ == "__main__":
    main()
