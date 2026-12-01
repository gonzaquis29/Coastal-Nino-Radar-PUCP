import { useEffect, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { Actualizacion } from "../api/tipos";
import { fechaCorta, llenar, T } from "../textos";

/** Aviso a las pantallas de que el equipo bajó datos nuevos. */
export const DATOS_NUEVOS = "radar-datos";
const REVISAR_MS = 60_000;
const VIEJO_MS = 2 * 60 * 60 * 1000;

const corta = (iso: string) => fechaCorta(iso.slice(0, 10)).replace(/ \d{4}$/, "");

function useActualizacion() {
  const [datos, setDatos] = useState<Actualizacion | null>(null);
  const ultima = useRef("");
  useEffect(() => {
    let vigente = true;
    const mirar = () =>
      api.actualizacion().then((a) => {
        if (!vigente || !a?.fallos) return;
        if (ultima.current && ultima.current !== a.actualizado) window.dispatchEvent(new Event(DATOS_NUEVOS));
        ultima.current = a.actualizado;
        setDatos(a);
      }, () => undefined);
    mirar();
    const reloj = window.setInterval(mirar, REVISAR_MS);
    return () => {
      vigente = false;
      window.clearInterval(reloj);
    };
  }, []);
  return datos;
}

/** En la cabecera de todas las pantallas: de cuándo es cada dato, y el aviso si algo falló o quedó viejo. */
export function Frescura() {
  const a = useActualizacion();
  if (!a) return null;
  const viejo = !!a.actualizado && Date.now() - Date.parse(`${a.actualizado}-05:00`) > VIEJO_MS;
  const problema = a.reiniciar
    ? T.comun.reiniciar
    : a.fallos.length
    ? T.comun.fallo_descarga
    : viejo
      ? T.comun.datos_viejos
      : a.enfen?.atrasado ? llenar(T.comun.enfen_atrasado, { fecha: corta(a.enfen.proximo) }) : "";
  return (
    <div className="frescura">
      {a.actualizado && <b>{llenar(T.comun.avisos_al, { fecha: corta(a.actualizado), hora: a.actualizado.slice(11, 16) })}</b>}
      {a.enfen && <span>{llenar(T.comun.enfen_al, { numero: a.enfen.numero, fecha: corta(a.enfen.fecha) })}</span>}
      {problema && <p role="status" className="frescura__problema">{problema}</p>}
    </div>
  );
}
