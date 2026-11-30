// Proyección y trazos del mapa: de longitud y latitud a un plano fijo, y de ahí a la pantalla con una sola escala.
type Anillo = number[][];
export interface Coleccion {
  features: {
    properties: { n?: number };
    geometry: { type: string; coordinates?: unknown; geometries?: unknown };
  }[];
}
export type Limites = [oeste: number, sur: number, este: number, norte: number];

export const PERU: Limites = [-81.35, -18.36, -68.65, -0.03];
// el recorte de web/public/mapa/relieve.webp (radar.monitoreo.relieve)
export const RELIEVE: Limites = [-92, -21.5, -60, 3.5];
// cambia cuando cambia el formato o el contenido de web/public/mapa: así ningún navegador usa una copia vieja
export const VERSION_MAPA = "3";
const K = 60;
const COS = Math.cos((9 * Math.PI) / 180); // a la latitud media del Perú, un grado de longitud mide esto
const MARGEN = 22;

export function proyectar(lon: number, lat: number): [number, number] {
  return [(lon + 82) * COS * K, (0.5 - lat) * K];
}

function trazo(anillo: Anillo): string {
  let d = "";
  for (let i = 0; i < anillo.length; i++) {
    const [x, y] = proyectar(anillo[i][0], anillo[i][1]);
    d += `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Trazo SVG de un Polygon, MultiPolygon o GeometryCollection; lo que no es área se ignora. */
export function caminoDe(g: Coleccion["features"][number]["geometry"]): string {
  if (g.type === "Polygon") return (g.coordinates as Anillo[]).map(trazo).join("");
  if (g.type === "MultiPolygon") return (g.coordinates as Anillo[][]).map((p) => p.map(trazo).join("")).join("");
  if (g.type === "GeometryCollection") return (g.geometries as (typeof g)[]).map(caminoDe).join("");
  return "";
}

/** Escala y desplazamiento para que los límites llenen la caja con un margen. */
export function encuadre([o, s, e, n]: Limites, ancho: number, alto: number) {
  const [x0, y0] = proyectar(o, n);
  const [x1, y1] = proyectar(e, s);
  const k = Math.max(0.01, Math.min((ancho - 2 * MARGEN) / (x1 - x0), (alto - 2 * MARGEN) / (y1 - y0)));
  return { k, tx: ancho / 2 - ((x0 + x1) / 2) * k, ty: alto / 2 - ((y0 + y1) / 2) * k };
}
