import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { Macroregion, Respuesta } from "../api/tipos";
import { Enlace } from "../App";
import { AvisoError } from "../componentes/Aviso";
import { Cita } from "../componentes/Cita";
import { SelectorLugar, useLugar } from "../componentes/Lugar";
import { Proposito } from "../componentes/Proposito";
import { useConsulta } from "../ganchos";
import { registrar } from "../registro/registro";
import { hoy, llenar, T } from "../textos";

const EJEMPLOS = [T.preguntar.ejemplo_5, T.preguntar.ejemplo_2, T.preguntar.ejemplo_4];
const DEL_TIEMPO = /llov|lluvia|temperatura|calor|fr[ií]o|aviso|huaico|viento|clima/i;
const CITAS_A_LA_VISTA = 2;
const LARGO_PREGUNTA = 500;

interface Intercambio {
  pregunta: string;
  respuesta: Respuesta;
}

// las preguntas sobreviven al cambiar de pestaña (solo en memoria: nada se guarda en el equipo)
let memoria: Intercambio[] = [];

/** D7: el agente en su propia pestaña, con la herramienta que usó y sus citas literales. */
export default function Preguntar() {
  const { lugar, elegir, lugares, macro } = useLugar();
  const [consulta, setConsulta] = useState("");
  const [historia, setHistoria] = useState<Intercambio[]>(() => memoria);
  const ultimaPregunta = useRef("");
  const [enCurso, setEnCurso] = useState("");
  const previas = useRef(historia.length);
  const pedido = useConsulta(
    (s, c: string, z: Macroregion, departamento?: string) =>
      api.preguntar({ consulta: c, macroregion: z, fecha: hoy(), departamento }, s),
  );
  const ultimo = useRef<HTMLDivElement>(null);
  const idEjemplos = useId();

  const preguntar = useCallback(
    async (c: string) => {
      const texto = c.trim().slice(0, LARGO_PREGUNTA);
      if (!texto) return;
      ultimaPregunta.current = texto;
      setEnCurso(texto);
      const r = await pedido.ejecutar(texto, macro ?? "lima", lugar.dep || undefined);
      if (!r) return;
      registrar({ evento: "preguntar", herramienta: r.herramienta, fuera_alcance: r.herramienta === "fuera_de_alcance" });
      setHistoria((h) => (memoria = [...h, { pregunta: texto, respuesta: r }]));
      setConsulta("");
    },
    [pedido, macro, lugar.dep],
  );

  useEffect(() => {
    if (historia.length > previas.current) {
      previas.current = historia.length;
      ultimo.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      ultimo.current?.focus({ preventScroll: true });
    }
  }, [historia.length]);

  return (
    <div className="pantalla pantalla--centro preguntar">
      <Proposito seccion="preguntar" />

      <form
        className="cuadro cuadro--pregunta"
        onSubmit={(e) => {
          e.preventDefault();
          preguntar(consulta);
        }}
      >
        <label htmlFor="pregunta" className="solo-lectores">
          {T.preguntar.cuadro}
        </label>
        <input
          id="pregunta"
          type="search"
          value={consulta}
          maxLength={LARGO_PREGUNTA}
          placeholder={T.preguntar.cuadro}
          enterKeyHint="send"
          autoComplete="off"
          onChange={(e) => setConsulta(e.target.value)}
        />
        <SelectorLugar lugar={lugar} lugares={lugares} elegir={elegir} soloRegion />
        <button type="submit" className="boton" disabled={pedido.cargando || !consulta.trim()}>
          {pedido.cargando ? T.preguntar.pensando : T.preguntar.boton}
        </button>
      </form>

      <div className="chips" role="group" aria-labelledby={idEjemplos}>
        <span id={idEjemplos} className="solo-lectores">{T.preguntar.ejemplos}</span>
        {EJEMPLOS.map((e) => (
          <button key={e} type="button" className="chip" disabled={pedido.cargando} onClick={() => preguntar(e)}>
            {e}
          </button>
        ))}
      </div>

      {pedido.cargando && (
        <p className="mensaje" role="status">
          <b>{enCurso}</b> {T.preguntar.pensando}
        </p>
      )}
      {pedido.error && <AvisoError tipo={pedido.error} reintentar={() => preguntar(ultimaPregunta.current)} />}

      {historia.length > 0 && (
        <ol className="conversacion" aria-label={T.preguntar.recientes}>
          {historia.map((h, i) => (
            <li key={i}>
              <h2 className="burbuja burbuja--usuario">
                <span className="solo-lectores">{T.preguntar.tu_pregunta}: </span>
                {h.pregunta}
              </h2>
              <div
                className="burbuja burbuja--respuesta aparece"
                ref={i === historia.length - 1 ? ultimo : undefined}
                tabIndex={-1}
                aria-live="polite"
              >
                <p className="como">
                  {T.preguntar.como}: <b>{T.preguntar[`h_${h.respuesta.herramienta}`]}</b>
                  {h.respuesta.herramienta !== "fuera_de_alcance" &&
                    ` · ${h.respuesta.entendido.macroregion_texto} · ${h.respuesta.entendido.fecha_texto}`}
                </p>
                <p className="burbuja__texto">{h.respuesta.texto.replaceAll("N.° ", "N.\u2060°\u00a0")}</p>
                <Citas r={h.respuesta} />
                {h.respuesta.herramienta !== "fuera_de_alcance" &&
                  (h.respuesta.herramienta === "estado_vigente" || DEL_TIEMPO.test(h.pregunta)) && (
                  <Enlace href="/mapa" className="burbuja__ir">{T.preguntar.ver_mi_zona}</Enlace>
                )}
                {h.respuesta.herramienta === "medir_discrepancia" && (
                  <Enlace href="/" className="burbuja__ir">{T.preguntar.ir_revisar}</Enlace>
                )}
              </div>
            </li>
          )).reverse()}
        </ol>
      )}
    </div>
  );
}

/** Las citas literales: las dos primeras a la vista y el resto plegado. */
function Citas({ r }: { r: Respuesta }) {
  const citas = r.citas.filter((c) => !c.cita.trim().endsWith(":"));
  const pintar = (c: Respuesta["citas"][number]) => (
    <Cita key={c.parrafo} texto={c.cita} comunicado={c.comunicado} fuente={c.fuente} url={c.url} />
  );
  if (!citas.length) return null;
  return (
    <div className="burbuja__citas">
      {citas.slice(0, CITAS_A_LA_VISTA).map(pintar)}
      {citas.length > CITAS_A_LA_VISTA && (
        <details className="plegado">
          <summary>{llenar(T.preguntar.mas_citas, { n: citas.length - CITAS_A_LA_VISTA })}</summary>
          {citas.slice(CITAS_A_LA_VISTA).map(pintar)}
        </details>
      )}
    </div>
  );
}
