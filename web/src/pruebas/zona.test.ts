// Cálculos de Mi zona con datos inventados, sin la API.
import { describe, expect, it } from "vitest";
import type { AvisoMapa, DatosMapa } from "../api/tipos";
import type { Lugar } from "../mapa/datos";
import { aRuta, avisosConZona, avisosDe, cifras, deRuta, indices, nivel, porZona, zonaElegida } from "../mapa/zona";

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
  it("rotula las cifras por zona y elige la que toca a la región", () => {
    const zonas = porZona(avisosConZona(datos, "2026-11-30"), "2026-11-30", "PIURA");
    expect(zonas["Costa norte"]).toEqual({ maxima: ["26", "37"] });
    expect(zonas["Sierra norte"]).toEqual({ maxima: ["22", "30"], lluvia: ["100", null] });
    expect(zonaElegida(zonas, "PIURA", "")).toBe("Costa norte");
    expect(zonaElegida(zonas, "PIURA", "Sierra norte")).toBe("Sierra norte");
    expect(porZona(avisosConZona(datos, "2026-11-30"), "2026-11-30", "LIMA")).toEqual({});
  });
  it("no muestra cifras de regiones que el departamento no tiene", () => {
    const texto = "El lunes 30 de noviembre, se prevé temperaturas entre 20 °C y 30 °C en la costa centro, de 10 °C y 20 °C en la sierra centro, y de 25 °C y 33 °C en la selva centro y sur.";
    const delDia = [{ a: { ...aviso(3, "INCREMENTO"), texto }, z: datos.zonas["1"]["2026-11-30"] }];
    expect(Object.keys(porZona(delDia, "2026-11-30", "LIMA"))).toEqual(["Costa centro", "Sierra centro"]);
    expect(Object.keys(porZona(delDia, "2026-11-30", "CALLAO"))).toEqual(["Costa centro"]);
    expect(Object.keys(porZona(delDia, "2026-11-30", "JUNIN"))).toEqual(["Sierra centro", "Selva centro y sur"]);
    expect(deRuta("#%E0%A4%A///0")).toBeNull();
  });
  it("guarda el lugar en la dirección", () => {
    const e = { dep: "LA LIBERTAD", prov: "TRUJILLO", dist: "" };
    expect(aRuta(e, 1)).toBe("#LA%20LIBERTAD/TRUJILLO//1");
    expect(deRuta(aRuta(e, 1))).toEqual({ ...e, dia: 1 });
    expect(deRuta("#PIURA//x/9")).toEqual({ dep: "PIURA", prov: "", dist: "x", dia: 2 });
    expect(deRuta("")).toBeNull();
  });
});
