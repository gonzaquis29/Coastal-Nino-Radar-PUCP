// El mismo lugar (región, provincia y distrito) para Mi zona, Revisar y Preguntar.
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { DatosMapa, Macroregion } from "../api/tipos";
import { guardado } from "../ganchos";
import { type Lugar as Punto, macroregionDe, titulo } from "../mapa/datos";
import { VERSION_MAPA } from "../mapa/geometria";
import { type Eleccion, indices, unicos } from "../mapa/zona";
import { T } from "../textos";
import { DATOS_NUEVOS } from "./Frescura";

export const LUGAR_GUARDADO = "radar.mizona";
const Z = T.zona;
const NADA: Eleccion = { dep: "", prov: "", dist: "" };

function leido(): Eleccion {
  try {
    const g = JSON.parse(guardado.leer(LUGAR_GUARDADO) ?? "null") as Eleccion | null;
    return g && typeof g.dep === "string" ? { dep: g.dep, prov: g.prov ?? "", dist: g.dist ?? "" } : NADA;
  } catch {
    return NADA;
  }
}

export const nombreDe = (e: Eleccion) => (e.dist ? titulo(e.dist) : e.prov ? titulo(e.prov) : e.dep ? titulo(e.dep) : Z.todo_peru);

export function useLugar() {
  const [lugar, setLugar] = useState(leido);
  const [lugares, setLugares] = useState<Punto[]>([]);
  const [mapa, setMapa] = useState<DatosMapa | null>(null);
  useEffect(() => {
    let vigente = true;
    const cargar = () => {
      api.mapa().then((d) => vigente && d?.disponible && setMapa(d), () => undefined);
    };
    fetch(`/mapa/lugares.json?v=${VERSION_MAPA}`, { credentials: "omit" })
      .then((r) => r.json())
      .then((l) => vigente && Array.isArray(l) && setLugares(l as Punto[]), () => undefined);
    cargar();
    window.addEventListener(DATOS_NUEVOS, cargar);
    return () => {
      vigente = false;
      window.removeEventListener(DATOS_NUEVOS, cargar);
    };
  }, []);
  const elegir = useCallback((e: Eleccion) => {
    guardado.escribir(LUGAR_GUARDADO, JSON.stringify(e));
    setLugar(e);
  }, []);
  const macro: Macroregion | null = mapa && lugar.dep ? macroregionDe(mapa, lugar.dep) : null;
  return { lugar, elegir, lugares, mapa, macro };
}

interface Props {
  lugar: Eleccion;
  lugares: Punto[];
  elegir: (e: Eleccion) => void;
  /** Solo la región (Preguntar responde por departamento). */
  soloRegion?: boolean;
}

export function SelectorLugar({ lugar, lugares, elegir, soloRegion }: Props) {
  const campo = (k: keyof Eleccion, etiqueta: string, opciones: string[], vacio: string, apagado: boolean) => (
    <select
      aria-label={etiqueta} disabled={apagado} value={lugar[k]}
      onChange={(ev) => {
        const v = ev.target.value;
        elegir(k === "dep" ? { dep: v, prov: "", dist: "" } : k === "prov" ? { ...lugar, prov: v, dist: "" } : { ...lugar, dist: v });
      }}
    >
      <option value="">{vacio}</option>
      {opciones.map((v) => <option key={v} value={v}>{titulo(v)}</option>)}
    </select>
  );
  return (
    <div className="lugar-selector">
      {campo("dep", Z.region, unicos(lugares, 0, indices(lugares)), Z.todo_peru, !lugares.length)}
      {!soloRegion && campo("prov", Z.provincia, lugar.dep ? unicos(lugares, 1, indices(lugares, lugar.dep)) : [], Z.provincia, !lugar.dep)}
      {!soloRegion && campo("dist", Z.distrito, lugar.prov ? unicos(lugares, 2, indices(lugares, lugar.dep, lugar.prov)) : [], Z.distrito, !lugar.prov)}
    </div>
  );
}
