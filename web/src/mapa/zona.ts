// Cálculos de Mi zona sobre los datos de la API: sin React, para poder probarlos.
import type { AvisoMapa, DatosMapa } from "../api/tipos";
import { diaMas, type Lugar, titulo } from "./datos";

export type Medida = "maxima" | "minima" | "lluvia" | "viento";
/** Una cifra del aviso: [zona, desde, hasta o null, unidad]. */
export type Cifra = [zona: string, desde: string, hasta: string | null, unidad: string];
export interface Eleccion {
  dep: string;
  prov: string;
  dist: string;
}

const NORTE = ["TUMBES", "PIURA", "LAMBAYEQUE", "LA LIBERTAD", "CAJAMARCA", "AMAZONAS", "LORETO", "SAN MARTIN"];
const SUR = ["AREQUIPA", "MOQUEGUA", "TACNA", "PUNO", "CUSCO", "APURIMAC", "MADRE DE DIOS"];
const SELVA = ["LORETO", "UCAYALI", "MADRE DE DIOS", "SAN MARTIN", "AMAZONAS"];
const SIERRA = ["PUNO", "CUSCO", "APURIMAC", "AYACUCHO", "HUANCAVELICA", "JUNIN", "PASCO", "HUANUCO", "CAJAMARCA"];
// las regiones naturales que tiene cada departamento: nadie debe ver cifras de «selva» en Lima o de «costa» en Cusco
const CON_COSTA = ["TUMBES", "PIURA", "LAMBAYEQUE", "LA LIBERTAD", "ANCASH", "LIMA", "CALLAO", "ICA", "AREQUIPA", "MOQUEGUA", "TACNA"];
const SIN_SIERRA = ["TUMBES", "CALLAO", "SAN MARTIN", "LORETO", "UCAYALI", "MADRE DE DIOS"];
const CON_SELVA = ["AMAZONAS", "SAN MARTIN", "LORETO", "UCAYALI", "MADRE DE DIOS", "CAJAMARCA", "LA LIBERTAD", "HUANUCO", "PASCO", "JUNIN", "AYACUCHO", "CUSCO", "PUNO", "HUANCAVELICA"];

/** La zona del aviso («Sierra sur», «Costa de Ica») existe dentro del departamento. */
function tieneRegion(dep: string, zona: string): boolean {
  if (zona.startsWith("Costa")) return CON_COSTA.includes(dep);
  if (zona.startsWith("Sierra")) return !SIN_SIERRA.includes(dep);
  return CON_SELVA.includes(dep);
}
export const DIAS_VISTOS = 3;

const mayus = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** Los días que muestra la pantalla (hoy y los dos siguientes), en AAAA-MM-DD. */
export const diasDe = (d: DatosMapa) => Array.from({ length: DIAS_VISTOS }, (_, i) => diaMas(d.ahora, i));

/** Los avisos con zona publicada ese día y todavía vigentes. */
export function avisosConZona(d: DatosMapa, dia: string) {
  return d.avisos
    .map((a) => ({ a, z: d.zonas[String(a.numero)]?.[dia] }))
    .filter((x): x is { a: AvisoMapa; z: NonNullable<typeof x.z> } => !!x.z && x.z.fin >= d.ahora);
}

/** Índices de los lugares dentro de lo elegido (vacío = todo el país). */
export function indices(lugares: Lugar[], dep = "", prov = "", dist = ""): number[] {
  const salida: number[] = [];
  lugares.forEach(([d, p, t], i) => {
    if ((!dep || d === dep) && (!prov || p === prov) && (!dist || t === dist)) salida.push(i);
  });
  return salida;
}

export const unicos = (lugares: Lugar[], k: 0 | 1 | 2, ids: number[]) => [...new Set(ids.map((i) => lugares[i][k]))].sort();

type ConZona = ReturnType<typeof avisosConZona>;

/** El nivel más alto de los avisos del día en esos lugares. */
export const nivel = (delDia: ConZona, ids: number[]) =>
  delDia.reduce((m, { z }) => ids.reduce((n, k) => Math.max(n, Number(z.distritos[k] ?? 0)), m), 0);

/** Los avisos que tocan esos lugares, del nivel más alto al más bajo. */
export const avisosDe = (delDia: ConZona, ids: number[]) =>
  delDia
    .map(({ a, z }) => ({ a, n: ids.reduce((m, k) => Math.max(m, Number(z.distritos[k] ?? 0)), 0) }))
    .filter((x) => x.n)
    .sort((x, y) => y.n - x.n);

/** Cifras del pronóstico de un día, copiadas del texto del aviso. Se descartan los rangos invertidos. */
export function cifras(texto: string, iso: string): Cifra[] {
  const marcas = [...texto.matchAll(/El (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo) 0?(\d{1,2}) de \p{L}+,? se (?:prevén?|esperan?)/gu)];
  const k = marcas.findIndex((m) => +m[1] === +iso.slice(8, 10));
  if (k < 0) return [];
  const tramo = texto.slice(marcas[k].index, marcas[k + 1]?.index ?? undefined).split("Fecha:")[0];
  const patron =
    /(?:entre|cercan[oa]s a(?: los)?|, de| y de) (\d+(?:\.\d+)?)(?: ?(?:°C|mm\/día|km\/h))?(?: y (?:valores )?(\d+(?:\.\d+)?))? ?(°C|mm\/día|km\/h) en la ((?:costa|sierra|selva)[^.,]*?)(?=,| y (?:valores|registros|entre|de \d)|\.(?:\s|$))/g;
  return [...tramo.matchAll(patron)].filter((m) => !m[2] || +m[1] <= +m[2]).map((m) => [mayus(m[4]), m[1], m[2] ?? null, m[3]]);
}

const medidaDe = (a: AvisoMapa, u: string): Medida =>
  u === "mm/día" ? "lluvia" : u === "km/h" ? "viento" : /nocturna|descenso/i.test(a.titulo) ? "minima" : "maxima";

const rumbo = (dep: string) => (!dep ? "" : NORTE.includes(dep) ? "norte" : SUR.includes(dep) ? "sur" : "centro");

/** { zona: { medida: [desde, hasta] } } con lo que dicen los avisos del día. Valen para una zona, nunca para un distrito. */
export function porZona(delDia: ConZona, dia: string, dep: string): Record<string, Partial<Record<Medida, [string, string | null]>>> {
  const r = rumbo(dep);
  const salida: Record<string, Partial<Record<Medida, [string, string | null]>>> = {};
  for (const { a } of delDia) {
    for (const [z, a1, a2, u] of cifras(a.texto, dia)) {
      if (r && !z.includes(r) && !z.includes(titulo(dep))) continue;
      if (dep && !tieneRegion(dep, z)) continue;
      (salida[z] ??= {})[medidaDe(a, u)] = [a1, a2];
    }
  }
  return salida;
}

/** La zona de las cifras: la que eligió la persona o la que corresponde a la región. */
export function zonaElegida(zonas: Record<string, unknown>, dep: string, elegida: string): string {
  const nombres = Object.keys(zonas);
  if (nombres.includes(elegida)) return elegida;
  const prefiere = SELVA.includes(dep) ? "Selva" : SIERRA.includes(dep) ? "Sierra" : "Costa";
  return nombres.find((n) => n.startsWith(prefiere)) ?? nombres[0] ?? "";
}

/** La dirección #dep/prov/dist/dia. */
export function deRuta(hash: string): (Eleccion & { dia: number }) | null {
  if (!hash || hash === "#") return null;
  let partes: string[];
  try {
    partes = hash.slice(1).split("/").map((x) => decodeURIComponent(x));
  } catch {
    return null; // una dirección mal escrita no debe tumbar la pantalla
  }
  const [dep = "", prov = "", dist = "", dia = "0"] = partes;
  return { dep, prov, dist, dia: Math.min(DIAS_VISTOS - 1, Math.max(0, Number(dia) || 0)) };
}

export const aRuta = (e: Eleccion, dia: number) => `#${[e.dep, e.prov, e.dist, dia].map((x) => encodeURIComponent(x)).join("/")}`;
