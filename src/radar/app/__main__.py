"""python -m radar.app [--puerto 8000] [--sin-actualizar]: abre la app en http://localhost:8000."""

import argparse
import logging

import uvicorn

from radar import config
from radar.app import actualizador

PUERTO = 8000


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--puerto", type=int, default=PUERTO)
    parser.add_argument("--sin-actualizar", action="store_true", help="no descarga datos mientras la app está abierta")
    parser.add_argument(
        "--horas",
        type=float,
        default=config.HORAS_ACTUALIZAR_TODO,
        help="cada cuántas horas corre la actualización completa (avisos, ENFEN y cifras)",
    )
    args = parser.parse_args()
    config.HORAS_ACTUALIZAR_TODO = args.horas
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if not args.sin_actualizar:
        actualizador.iniciar()
    uvicorn.run("radar.app.api:app", host="127.0.0.1", port=args.puerto)


if __name__ == "__main__":
    main()
