"""python -m radar.app [--puerto 8000] [--sin-actualizar]: abre la app en http://localhost:8000."""

import argparse
import logging

import uvicorn

from radar.app import actualizador

PUERTO = 8000


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--puerto", type=int, default=PUERTO)
    parser.add_argument("--sin-actualizar", action="store_true", help="no descarga avisos mientras la app está abierta")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if not args.sin_actualizar:
        actualizador.iniciar()
    uvicorn.run("radar.app.api:app", host="127.0.0.1", port=args.puerto)


if __name__ == "__main__":
    main()
