"""Límites y lugares del mapa -> web/public/mapa/*.json. Ya están en el repo: no hace falta correrlo.

Fuentes: geoBoundaries PER ADM2 (IGN / OCHA, CC BY 3.0 IGO) en data/raw/limites/adm2.geojson y
github.com/jmcastagnetto/ubigeo-peru-aumentado (MIT) en data/raw/ubigeo/distrito.csv.

Uso: python -m radar.monitoreo.mapa_base
"""

import collections
import json

import shapely
from shapely.geometry import Point, shape

from radar import config
from radar.comun.archivos import escribir_atomico, leer_csv

TOLERANCIA = 0.025  # grados: se simplifica la cobertura completa, así las provincias vecinas no dejan rendijas
CIERRE = 0.004  # une las provincias vecinas
AREA_MINIMA = 0.002  # islas que no se verían


def _redondo(x):
    return round(x, 3)


def geometria(g):
    """GeoJSON con 3 decimales y sin los pedazos que no se verían."""
    partes = [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon"]
    grandes = [p for p in partes if p.area > AREA_MINIMA] or [max(partes, key=lambda p: p.area)]
    anillos = [[[[_redondo(x), _redondo(y)] for x, y in p.exterior.coords]] for p in grandes]
    return {"type": "MultiPolygon", "coordinates": anillos}


def rasgo(g, **propiedades):
    return {"type": "Feature", "properties": propiedades, "geometry": geometria(g)}


def escribir(nombre, datos):
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    escribir_atomico(config.DIR_WEB / "public" / "mapa" / nombre, texto.encode("utf-8"))


def leer_lugares():
    filas = leer_csv(config.DIR_RAW / "ubigeo" / "distrito.csv")
    validas = [d for d in filas if d["latitude"] not in ("", "NA") and d["longitude"] not in ("", "NA")]
    return [
        [d["departamento"], d["provincia"], d["distrito"],
         _redondo(float(d["latitude"])), _redondo(float(d["longitude"]))]
        for d in validas
    ]  # fmt: skip


def main():
    crudo = json.loads((config.DIR_RAW / "limites" / "adm2.geojson").read_text(encoding="utf-8"))["features"]
    detallados = [shape(f["geometry"]).buffer(0) for f in crudo]
    simples = [shapely.make_valid(g) for g in shapely.coverage_simplify(detallados, TOLERANCIA)]
    arbol = shapely.STRtree(detallados)
    lugares = leer_lugares()
    votos = [collections.Counter() for _ in detallados]
    for dep, _, _, lat, lon in lugares:
        for i in arbol.query(Point(lon, lat), predicate="within"):
            votos[i][dep] += 1
    por_dep, provincias = {}, {}
    for g, v in zip(simples, votos, strict=True):
        if v:
            dep = v.most_common(1)[0][0]
            por_dep.setdefault(dep, []).append(g)
            provincias.setdefault(dep, []).append(rasgo(g))
    departamentos = []
    for dep, gs in sorted(por_dep.items()):
        union = shapely.union_all(gs).buffer(CIERRE, join_style="mitre").buffer(-CIERRE, join_style="mitre")
        mayor = max(getattr(union, "geoms", [union]), key=lambda p: p.area)
        c = mayor.centroid if mayor.contains(mayor.centroid) else mayor.representative_point()
        limites = [_redondo(x) for x in union.bounds]
        departamentos.append(rasgo(union.simplify(0.004), id=dep, c=[_redondo(c.x), _redondo(c.y)], b=limites))
    escribir("base.json", {"type": "FeatureCollection", "features": departamentos})
    escribir("provincias.json", provincias)
    escribir("lugares.json", lugares)


if __name__ == "__main__":
    main()
