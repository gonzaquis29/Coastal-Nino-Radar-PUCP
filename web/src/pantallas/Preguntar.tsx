import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { Interes, Macroregion, Respuesta } from "../api/tipos";
import { AvisoError } from "../componentes/Aviso";
import { Cita } from "../componentes/Cita";
import { Enlace } from "../App";
import { useConsulta } from "../ganchos";
import { SelectorLugar, useLugar } from "../componentes/Lugar";
import { registrar } from "../registro/registro";
import { hoy, T } from "../textos";
import { Proposito } from "../componentes/Proposito";

// ejemplos agrupados por lo que la pantalla sabe responder
const GRUPOS: [string, string[]][] = [
  [T.preguntar.grupo_hoy, [T.preguntar.ejemplo_1, T.preguntar.ejemplo_5, T.preguntar.ejemplo_3]],
  [T.preguntar.grupo_pronostico, [T.preguntar.ejemplo_2, T.preguntar.ejemplo_4]],
  [T.preguntar.grupo_hacer, [T.preguntar.ejemplo_6]],
];
const DEL_TIEMPO = /llov|lluvia|temperatura|calor|fr[ií]o|aviso|huaico|viento|clima/i;
const ZONAS = Object.entries(T.macroregiones) as [Macroregion, string][];
const INTERESES = Object.entries(T.intereses) as [Interes, string][];
const LARGO_PREGUNTA = 500;

interface Intercambio {
  pregunta: string;
  respuesta: Respuesta;
}

type Ajustes = { macroregion: Macroregion; fecha: string; interes: Interes };

// las preguntas sobreviven al cambiar de pestaña (solo en memoria: nada se guarda en el equipo)
let memoria: Intercambio[] = [];

/** D7: el agente en su propia pestaña, con sus citas literales y lo que entendió a la vista y editable. */
export default function Preguntar() {
  const { lugar, elegir, lugares, macro } = useLugar();
  const [consulta, setConsulta] = useState("");
  const [historia, setHistoria] = useState<Intercambio[]>(() => memoria);
  const ultimaPregunta = useRef<{ texto: string; ajustes?: Ajustes } | null>(null);
  const [enCurso, setEnCurso] = useState("");
  const previas = useRef(historia.length);
  const pedido = useConsulta(
    (s, c: string, z: Macroregion, f: string, i?: Interes, departamento?: string) =>
      api.preguntar({ consulta: c, macroregion: z, fecha: f, interes: i, departamento }, s),
  );
  const ultimo = useRef<HTMLDivElement>(null);
  const idEjemplos = useId();

  const preguntar = useCallback(
    async (c: string, ajustes?: Ajustes) => {
      const texto = c.trim().slice(0, LARGO_PREGUNTA);
      if (!texto) return;
      ultimaPregunta.current = { texto, ajustes };
      setEnCurso(texto);
      const r = await pedido.ejecutar(
        texto,
        ajustes?.macroregion ?? macro ?? "lima",
        ajustes?.fecha ?? hoy(),
        ajustes?.interes,
        ajustes ? undefined : lugar.dep || undefined,
      );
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
    <div className="pantalla preguntar">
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
        <div className="cuadro__zona">
          <span aria-hidden="true">{T.preguntar.zona_respuestas}</span>
          <SelectorLugar lugar={lugar} lugares={lugares} elegir={elegir} soloRegion />
        </div>
        <button type="submit" className="boton" disabled={pedido.cargando || !consulta.trim()}>
          {pedido.cargando ? T.preguntar.pensando : T.preguntar.boton}
        </button>
      </form>

      <div className="ejemplos">
        <p id={idEjemplos} className="campo__etiqueta">
          {T.preguntar.ejemplos}
        </p>
        <div className="grupos" role="group" aria-labelledby={idEjemplos}>
          {GRUPOS.map(([grupo, ejemplos]) => (
            <div key={grupo} className="grupos__fila">
              <span>{grupo}</span>
              <div className="chips">
                {ejemplos.map((e) => (
                  <button key={e} type="button" className="chip" disabled={pedido.cargando} onClick={() => preguntar(e)}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {pedido.cargando && (
        <p className="mensaje" role="status">
          <b>{enCurso}</b> {T.preguntar.pensando}
        </p>
      )}
      {pedido.error && (
        <AvisoError
          tipo={pedido.error}
          reintentar={() => ultimaPregunta.current && preguntar(ultimaPregunta.current.texto, ultimaPregunta.current.ajustes)}
        />
      )}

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
                <span className="solo-lectores">{T.preguntar.respuesta}: </span>
                <p className="burbuja__texto">{h.respuesta.texto.replaceAll("N.° ", "N.⁠° ")}</p>
                {h.respuesta.citas.length > 0 && (
                  <div className="burbuja__citas">
                    <h3 className="burbuja__subtitulo">{T.preguntar.citas}</h3>
                    {h.respuesta.citas.filter((c) => !c.cita.trim().endsWith(":")).map((c) => (
                      <Cita key={c.parrafo} texto={c.cita} comunicado={c.comunicado} fuente={c.fuente} url={c.url} />
                    ))}
                  </div>
                )}
                {h.respuesta.herramienta !== "fuera_de_alcance" && DEL_TIEMPO.test(h.pregunta) && (
                  <Enlace href="/mapa" className="burbuja__ir">{T.preguntar.ver_mi_zona}</Enlace>
                )}
                {h.respuesta.herramienta === "medir_discrepancia" && (
                  <Enlace href="/" className="burbuja__ir">{T.preguntar.ir_revisar}</Enlace>
                )}
                <Entendido r={h.respuesta} cargando={pedido.cargando} repetir={(ajustes) => preguntar(h.pregunta, ajustes)} />
              </div>
            </li>
          )).reverse()}
        </ol>
      )}
    </div>
  );
}

function Entendido({
  r,
  cargando,
  repetir,
}: {
  r: Respuesta;
  cargando: boolean;
  repetir: (a: { macroregion: Macroregion; fecha: string; interes: Interes }) => void;
}) {
  const [zona, setZona] = useState<Macroregion>(r.entendido.macroregion);
  const [fecha, setFecha] = useState(r.entendido.fecha);
  const [interes, setInteres] = useState<Interes>(r.entendido.interes);
  const id = useId();
  const cambio = zona !== r.entendido.macroregion || fecha !== r.entendido.fecha || interes !== r.entendido.interes;
  return (
    <details className="entendido">
      <summary>{T.preguntar.entendido}: {r.entendido.macroregion_texto} · {r.entendido.fecha_texto}</summary>
      <p className="bloque__ayuda">{T.preguntar.entendido_ayuda}</p>
      <div className="entendido__campos">
        <div className="campo">
          <label htmlFor={`${id}-zona`} className="campo__etiqueta">
            {T.preguntar.zona}
          </label>
          <select id={`${id}-zona`} value={zona} onChange={(e) => setZona(e.target.value as Macroregion)}>
            {ZONAS.map(([z, t]) => (
              <option key={z} value={z}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-fecha`} className="campo__etiqueta">
            {T.preguntar.fecha}
          </label>
          <input id={`${id}-fecha`} type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-tema`} className="campo__etiqueta">
            {T.preguntar.tema}
          </label>
          <select id={`${id}-tema`} value={interes} onChange={(e) => setInteres(e.target.value as Interes)}>
            {INTERESES.map(([i, t]) => (
              <option key={i} value={i}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="button"
        className="boton boton--sutil"
        disabled={!cambio || cargando || !fecha}
        onClick={() => repetir({ macroregion: zona, fecha, interes })}
      >
        {T.preguntar.repetir}
      </button>
    </details>
  );
}
