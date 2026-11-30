"""Límites y lugares del mapa -> web/public/mapa/*.json; tildes de los nombres -> web/src/generado/tildes.json.

Ya están en el repo: no hace falta correrlo.

Fuentes: geoBoundaries PER ADM2 (IGN / OCHA, CC BY 3.0 IGO) en data/raw/limites/adm2.geojson y
github.com/jmcastagnetto/ubigeo-peru-aumentado (MIT) en data/raw/ubigeo/distrito.csv.

Uso: python -m radar.monitoreo.mapa_base
"""

import collections
import json
import re
import unicodedata

import shapely
from shapely.geometry import Point, shape

from radar import config
from radar.comun.archivos import escribir_atomico, leer_csv

TOLERANCIA = 0.025  # grados: se simplifica la cobertura completa, así las provincias vecinas no dejan rendijas
CIERRE = 0.004  # une las provincias vecinas
AREA_MINIMA = 0.002  # islas que no se verían
# El ubigeo escribe los nombres en mayúsculas sin tilde. Las tildes salen de la columna «capital» (que sí las lleva) y,
# para las palabras que no aparecen ahí, de esta lista
CON_TILDE = (
    "Áncash Apurímac Huánuco Junín Perú Víctor Ramón Belén Asunción Concepción Encarnación Purísima Santísima Ángeles "
    "Ángel Lucía Inés Sebastián Julián Joaquín Agustín Fermín Germán Simón Cristóbal Bolívar Huáscar Túpac Jerónimo "
    "Matías Tomás Nicolás Bartolomé Raúl Héroes Unión Marañón Sóndor Tallán Morropón Veintiséis Mórrope Túcume Jaén "
    "Monsefú Etén Chepén Nepeña Camaná Celendín Rímac Breña Pachacámac Lurín Ancón Végueta Máncora Órganos Frías Virú "
    "Paiján Rázuri Pucará Sánchez Gálvez Pérez Rodríguez Ramírez Fernández Jiménez González Martínez López Gómez Díaz "
    "Cáceres Andrés Jesús José María Martín"
)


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


def _plano(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").upper()


def tildes():
    """{PALABRA: Palabra} para escribir con tilde los nombres del ubigeo; gana la forma más usada."""
    formas = collections.defaultdict(collections.Counter)
    for d in leer_csv(config.DIR_RAW / "ubigeo" / "distrito.csv"):
        for w in re.findall(r"[^\W\d_]+", d["capital"]):
            formas[_plano(w)][w[0].upper() + w[1:].lower()] += 1
    for w in CON_TILDE.split():
        formas[_plano(w)][w] += 1000
    salida = {}
    for clave, contador in sorted(formas.items()):
        forma = contador.most_common(1)[0][0]
        if _plano(forma) != forma.upper():
            salida[clave] = forma
    return salida


def main():
    crudo = json.loads((config.DIR_RAW / "limites" / "adm2.geojson").read_text(encoding="utf-8"))["features"]
    detallados = [shape(f["geometry"]).buffer(0) for f in crudo]
    simples = [shapely.make_valid(g) for g in shapely.coverage_simplify(detallados, TOLERANCIA)]
    arbol = shapely.STRtree(detallados)
    lugares = leer_lugares()
    votos = [collections.Counter() for _ in detallados]
    for dep, prov, _, lat, lon in lugares:
        for i in arbol.query(Point(lon, lat), predicate="within"):
            votos[i][(dep, prov)] += 1
    por_dep, provincias = {}, {}
    for g, v in zip(simples, votos, strict=True):
        if v:
            # el departamento y el nombre de la provincia, por mayoría de los distritos que caen dentro
            dep, prov = v.most_common(1)[0][0]
            por_dep.setdefault(dep, []).append(g)
            provincias.setdefault(dep, []).append(rasgo(g, id=prov))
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
    texto = json.dumps(tildes(), ensure_ascii=False, indent=0) + "\n"
    escribir_atomico(config.DIR_WEB / "src" / "generado" / "tildes.json", texto.encode("utf-8"))


if __name__ == "__main__":
    main()
