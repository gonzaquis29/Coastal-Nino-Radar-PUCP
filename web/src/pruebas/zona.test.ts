// Cálculos de Mi zona con datos inventados, sin la API.
import { describe, expect, it } from "vitest";
import type { AvisoMapa, DatosMapa } from "../api/tipos";
import type { Lugar } from "../mapa/datos";
import { aRuta, avisosConZona, avisosDe, cifras, cifrasPorDepartamento, deRuta, indices, medidasDe, nivel, porRegion, regionElegida } from "../mapa/zona";

const TEXTO =
  "El lunes 30 de noviembre, se prevé temperaturas máximas entre 26 °C y 37 °C en la costa norte, y de 22 °C y 30 °C en la sierra norte. " +
  "Se esperan acumulados cercanos a los 100 mm/día en la sierra norte. " +
  "El martes 1 de diciembre, se prevén temperaturas entre 14 °C y 1 °C en la sierra sur. Fecha: 30/11";
const aviso = (numero: number, titulo: string): AvisoMapa => ({
  numero, peligro: "calor", titulo, texto: TEXTO, nivel: "rojo", emision: "2026-11-29", inicio: "2026-11-30T00:00:00", fin: "2026-12-01T23:59:00", url: "https://ejemplo",
});
const lugares: Lugar[] = [["PIURA", "PIURA", "CASTILLA", -5, -80], ["PIURA", "SULLANA", "SULLANA", -4.9, -80.7], ["LIMA", "LIMA", "LIMA", -12, -77]];
const datos: DatosMapa = {
  disponible: true,
  ahora: "2026-11-30T10:00:00",
  actualizado: "2026-11-30T10:00:00",
  avisos: [aviso(1, "INCREMENTO DE TEMPERATURA DIURNA"), aviso(2, "DESCENSO DE TEMPERATURA NOCTURNA")],
  notas: [],
  sismos: [],
  zonas: {
    "1": { "2026-11-30": { inicio: "", fin: "2026-11-30T23:59:59", distritos: "430" } },
    "2": { "2026-11-30": { inicio: "", fin: "2026-11-30T05:00:00", distritos: "444" } },
  },
  macroregiones: {},
  fuentes: {},
};

describe("Mi zona", () => {
  it("copia las cifras del día y descarta los rangos invertidos", () => {
    expect(cifras(TEXTO, "2026-11-30")).toEqual([
      ["Costa norte", "26", "37", "°C"],
      ["Sierra norte", "22", "30", "°C"],
      ["Sierra norte", "100", null, "mm/día"],
    ]);
    expect(cifras(TEXTO, "2026-12-01")).toEqual([]);
    expect(cifras(TEXTO, "2026-12-05")).toEqual([]);
  });
  it("ignora las zonas de los avisos ya vencidos", () => {
    expect(avisosConZona(datos, "2026-11-30").map((x) => x.a.numero)).toEqual([1]);
  });
  it("da el nivel más alto de lo elegido", () => {
    const hoy = avisosConZona(datos, "2026-11-30");
    expect(nivel(hoy, indices(lugares, "PIURA"))).toBe(4);
    expect(nivel(hoy, indices(lugares, "PIURA", "SULLANA"))).toBe(3);
    expect(nivel(hoy, indices(lugares, "LIMA"))).toBe(0);
    expect(avisosDe(hoy, indices(lugares, "LIMA"))).toEqual([]);
  });
  const delDia = (texto: string, titulo: string, numero = 3) => ({
    a: { ...aviso(numero, titulo), texto }, z: datos.zonas["1"]["2026-11-30"],
  });
  it("da las cifras por región natural y recuerda de qué aviso salen", () => {
    const r = porRegion(avisosConZona(datos, "2026-11-30"), "2026-11-30", "PIURA");
    expect(r.Costa?.maxima).toEqual({ valor: ["26", "37"], zona: "Costa norte", aviso: 1 });
    expect(r.Sierra?.lluvia?.valor).toEqual(["100", null]);
    expect(regionElegida(r, "PIURA", "")).toBe("Costa");
    expect(regionElegida(r, "PIURA", "Sierra")).toBe("Sierra");
    expect(porRegion(avisosConZona(datos, "2026-11-30"), "2026-11-30", "LIMA")).toEqual({});
  });
  it("junta el viento que el aviso da para una costa precisa", () => {
    const viento = "El lunes 30 de noviembre, se prevén vientos con velocidades cercanas a los 32 km/h en la costa de Lima y Áncash, de 34 km/h en la costa de Ica y de 22 km/h en la costa de Arequipa.";
    const dia = [delDia(viento, "INCREMENTO DE VIENTO EN LA COSTA CENTRO Y SUR")];
    expect(porRegion(dia, "2026-11-30", "LIMA").Costa?.viento?.valor).toEqual(["32", null]);
    expect(porRegion(dia, "2026-11-30", "ICA").Costa?.viento?.valor).toEqual(["34", null]);
    expect(porRegion(dia, "2026-11-30", "AREQUIPA").Costa?.viento?.valor).toEqual(["22", null]);
    expect(porRegion(dia, "2026-11-30", "PIURA")).toEqual({});
  });
  it("lee las cifras que el aviso da por departamento", () => {
    const llovizna = "El lunes 30 de noviembre, se prevén acumulados de llovizna entre 0.5 y 2mm/día en Arequipa, y entre 0.5 y 2.5 mm/día en Moquegua y Tacna.";
    expect(cifrasPorDepartamento(llovizna, "2026-11-30").map((x) => x.slice(0, 3))).toEqual([
      ["Arequipa", "0.5", "2"], ["Moquegua", "0.5", "2.5"], ["Tacna", "0.5", "2.5"],
    ]);
    const dia = [delDia(llovizna, "LLOVIZNA EN LA COSTA SUR")];
    expect(porRegion(dia, "2026-11-30", "TACNA").Costa?.lluvia?.valor).toEqual(["0.5", "2.5"]);
    expect(porRegion(dia, "2026-11-30", "PUNO")).toEqual({});
  });
  it("no muestra cifras de regiones que el departamento no tiene", () => {
    const texto = "El lunes 30 de noviembre, se prevé temperaturas entre 20 °C y 30 °C en la costa centro, de 10 °C y 20 °C en la sierra centro, y de 25 °C y 33 °C en la selva centro y sur.";
    const dia = [delDia(texto, "INCREMENTO")];
    expect(Object.keys(porRegion(dia, "2026-11-30", "LIMA"))).toEqual(["Costa", "Sierra"]);
    expect(Object.keys(porRegion(dia, "2026-11-30", "CALLAO"))).toEqual(["Costa"]);
    expect(Object.keys(porRegion(dia, "2026-11-30", "JUNIN"))).toEqual(["Sierra", "Selva"]);
    expect(deRuta("#%E0%A4%A///0")).toBeNull();
  });
  it("sabe qué medida anuncia cada aviso", () => {
    expect(medidasDe(aviso(1, "INCREMENTO DE TEMPERATURA NOCTURNA"))).toEqual(["minima"]);
    expect(medidasDe({ ...aviso(2, "PRECIPITACIONES"), peligro: "lluvias" })).toEqual(["lluvia"]);
  });
  it("guarda el lugar en la dirección", () => {
    const e = { dep: "LA LIBERTAD", prov: "TRUJILLO", dist: "" };
    expect(aRuta(e, 1)).toBe("#LA%20LIBERTAD/TRUJILLO//1");
    expect(deRuta(aRuta(e, 1))).toEqual({ ...e, dia: 1 });
    expect(deRuta("#PIURA//x/9")).toEqual({ dep: "PIURA", prov: "", dist: "x", dia: 2 });
    expect(deRuta("")).toBeNull();
  });
});
