import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { Interes, Macroregion, Resultado as R } from "../api/tipos";
import { Enlace } from "../App";
import { AvisoError } from "../componentes/Aviso";
import { Cita } from "../componentes/Cita";
import { AvisosZona, PanelZona } from "../componentes/PanelZona";
import { QueHacer } from "../componentes/QueHacer";
import { magnitudDelMensaje, Resultado } from "../componentes/Resultado";
import { useConsulta, useZona } from "../ganchos";
import { registrar } from "../registro/registro";
import { hoy, llenar, T } from "../textos";
import { Proposito } from "../componentes/Proposito";

// Sin `field-sizing: content` (Firefox y Safari), el cuadro crece con el texto hasta el máximo del CSS (sección 15)
function crecer(el: HTMLTextAreaElement) {
  if (CSS.supports("field-sizing", "content")) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 4}px`;
}

const LARGO_MAXIMO = 20_000;
const LARGO_ENLACE = 1500; // lo que viaja en el fragmento # del enlace compartido
const ZONAS = Object.entries(T.macroregiones) as [Macroregion, string][];

/** El texto compartido viaja en el fragmento #t=…, que el navegador no envía al servidor (D6). */
function textoDelEnlace(): string {
  const m = window.location.hash.match(/^#t=(.*)$/s);
  if (!m) return "";
  try {
    return decodeURIComponent(m[1]).slice(0, LARGO_MAXIMO);
  } catch {
    return "";
  }
}

// lo escrito y su resultado sobreviven al cambiar de pestaña (solo en memoria: nada se guarda en el equipo)
let memoria: { texto: string; fecha: string; datos: R; pedido: { texto: string; zona: Macroregion; fecha: string } } | null = null;

const EJEMPLOS = [
  [T.verificar.ejemplo_a, T.verificar.ejemplo_a_texto],
  [T.verificar.ejemplo_b, T.verificar.ejemplo_b_texto],
  [T.verificar.ejemplo_c, T.verificar.ejemplo_c_texto],
];
const PUEDE = [
  ["coincide", "✓", T.verificar.puede_coincide, T.verificar.puede_coincide_texto],
  ["revisar", "!", T.verificar.puede_revisar, T.verificar.puede_revisar_texto],
  ["no_coincide", "✕", T.verificar.puede_no, T.verificar.puede_no_texto],
  ["neutro", "–", T.verificar.puede_sin, T.verificar.puede_sin_texto],
];

export default function Verificar() {
  const [zona, setZona] = useZona();
  const [previa] = useState(() => (textoDelEnlace() ? null : memoria));
  const [texto, setTexto] = useState(() => textoDelEnlace() || previa?.texto || "");
  const [fecha, setFecha] = useState(() => previa?.fecha ?? hoy());
  const [otraFecha, setOtraFecha] = useState(() => !!previa && previa.fecha !== hoy());
  const [faltaZona, setFaltaZona] = useState(false);
  const [vacio, setVacio] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const cuadro = useRef<HTMLTextAreaElement>(null);
  const zonaRef = useRef<HTMLDivElement>(null);
  const idAyuda = useId();
  const idFecha = useId();

  const estado = useConsulta((s, z: Macroregion, f: string) => api.estado(z, f, s));
  const resultado = useConsulta(
    (s, t: string, z: Macroregion, f: string, i?: Interes) => api.verificar({ texto: t, macroregion: z, fecha: f, interes: i }, s),
  );
  const interesConsulta = useConsulta(
    (s, t: string, z: Macroregion, f: string, i: Interes) => api.verificar({ texto: t, macroregion: z, fecha: f, interes: i }, s),
  );
  const pedido = useRef<{ texto: string; zona: Macroregion; fecha: string } | null>(previa?.pedido ?? null);

  const { setDatos } = resultado;
  useEffect(() => {
    if (previa) setDatos(previa.datos);
    // solo al volver a la pantalla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (resultado.datos && pedido.current) memoria = { texto, fecha, datos: resultado.datos, pedido: pedido.current };
  }, [resultado.datos, texto, fecha]);

  /** Un resultado solo vale para el texto, la zona y la fecha con que se pidió. */
  const olvidar = () => {
    resultado.reiniciar();
    interesConsulta.reiniciar();
    pedido.current = null;
    memoria = null;
    setCopiado(false);
  };
  const cambiarZona = (z: Macroregion) => {
    if (z !== zona) olvidar();
    setFaltaZona(false);
    setZona(z);
  };

  const { ejecutar: pedirEstado } = estado;
  useEffect(() => {
    if (zona) pedirEstado(zona, fecha || hoy());
  }, [zona, fecha, pedirEstado]);

  const verificar = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const t = texto.trim();
      if (!t) {
        resultado.reiniciar();
        memoria = null;
        setVacio(true);
        cuadro.current?.focus();
        return;
      }
      if (!zona) {
        setFaltaZona(true);
        zonaRef.current?.querySelector("button")?.focus();
        return;
      }
      setVacio(false);
      setCopiado(false);
      const f = fecha || hoy();
      pedido.current = { texto: t, zona, fecha: f };
      const r = await resultado.ejecutar(t, zona, f);
      if (!r) return;
      registrar({
        evento: "verificar",
        tipo_resultado: r.tipo,
        resultado: r.nivel ?? undefined,
        macroregion: zona,
        palabras: r.palabras,
      });
      requestAnimationFrame(() => {
        titulo.current?.scrollIntoView?.({ block: "start" }); // el resultado queda a la vista, no bajo el borde
        titulo.current?.focus({ preventScroll: true });
      });
    },
    [texto, zona, fecha, resultado],
  );

  const cambiarInteres = useCallback(
    async (i: Interes) => {
      const p = pedido.current;
      const actual = resultado.datos;
      if (!p || !actual) return;
      const r = await interesConsulta.ejecutar(p.texto, p.zona, p.fecha, i);
      if (r) resultado.setDatos({ ...actual, que_hacer: r.que_hacer } as R);
    },
    [interesConsulta, resultado],
  );

  const compartir = useCallback(async () => {
    const r = resultado.datos;
    const p = pedido.current;
    if (!r || !p) return;
    registrar({ evento: "compartir" });
    const c = r.estado.comunicado;
    const mensaje = c
      ? llenar(T.verificar.compartir_texto, { titulo: r.titulo, numero: c.numero, fecha: c.fecha_texto })
      : llenar(T.verificar.compartir_sin_comunicado, { titulo: r.titulo });
    const url = `${window.location.origin}/#t=${encodeURIComponent(p.texto.slice(0, LARGO_ENLACE))}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: T.comun.marca, text: mensaje, url });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${mensaje} ${url}`);
      setCopiado(true);
    } catch {
      /* sin portapapeles: no hay nada más que hacer */
    }
  }, [resultado.datos]);

  const r = resultado.datos;
  const fueraDeTema = r?.tipo === "fuera_de_tema";
  const tituloOficial = (fecha || hoy()) === hoy() ? T.verificar.oficial_hoy : T.verificar.oficial_fecha;
  return (
    <div className="pantalla">
      <Proposito seccion="verificar" />
      <div className="revisar">
        <div className="revisar__principal">
          <form className="cuadro" onSubmit={verificar} noValidate aria-labelledby="titulo-mensaje">
            <div className="paso" ref={zonaRef} role="group" aria-labelledby="titulo-paso-zona">
              <h2 id="titulo-paso-zona" className="paso__titulo">{T.verificar.paso_zona}</h2>
              <div className="segmentos">
                {ZONAS.map(([id, nombre]) => (
                  <button key={id} type="button" aria-pressed={zona === id} onClick={() => cambiarZona(id)}>
                    {nombre}
                  </button>
                ))}
              </div>
              {faltaZona && <p className="cuadro__ayuda cuadro__ayuda--error" role="alert">{T.verificar.falta_zona}</p>}
            </div>
            <div className="paso">
              <h2 id="titulo-mensaje" className="paso__titulo">{T.verificar.paso_mensaje}</h2>
              <label htmlFor="texto" className="solo-lectores">
                {T.verificar.cuadro}
              </label>
              <textarea
                id="texto"
                ref={cuadro}
                value={texto}
                maxLength={LARGO_MAXIMO}
                rows={3}
                placeholder={T.verificar.cuadro}
                aria-describedby={idAyuda}
                aria-invalid={vacio || undefined}
                onChange={(e) => {
                  setTexto(e.target.value);
                  if (vacio) setVacio(false);
                  if (resultado.datos || resultado.cargando) olvidar();
                  crecer(e.target);
                }}
              />
              <p id={idAyuda} className={vacio ? "cuadro__ayuda cuadro__ayuda--error" : "cuadro__ayuda"}>
                {vacio ? T.verificar.vacio : T.verificar.cuadro_ayuda}
              </p>
              <div className="cuadro__acciones">
                <button type="submit" className="boton boton--grande" disabled={resultado.cargando}>
                  {resultado.cargando ? T.verificar.verificando : T.verificar.boton}
                </button>
                {otraFecha ? (
                  <div className="cuadro__fecha">
                    <label htmlFor={idFecha} className="campo__etiqueta">
                      {T.verificar.fecha}
                    </label>
                    <input
                      id={idFecha}
                      type="date"
                      value={fecha}
                      min="2024-01-01"
                      max={hoy()}
                      onChange={(e) => {
                        olvidar();
                        setFecha(e.target.value);
                      }}
                    />
                    <button
                      type="button"
                      className="enlace-boton"
                      onClick={() => {
                        olvidar();
                        setFecha(hoy());
                        setOtraFecha(false);
                      }}
                    >
                      {T.verificar.fecha_hoy}
                    </button>
                  </div>
                ) : (
                  <button type="button" className="enlace-boton" onClick={() => setOtraFecha(true)}>
                    {T.verificar.otra_fecha}
                  </button>
                )}
              </div>
              <div className="ejemplos-mensaje" role="group" aria-label={T.verificar.ejemplos}>
                <span aria-hidden="true">{T.verificar.ejemplos}</span>
                {EJEMPLOS.map(([nombre, ejemplo]) => (
                  <button
                    key={nombre}
                    type="button"
                    className="chip"
                    onClick={() => {
                      olvidar();
                      setVacio(false);
                      setTexto(ejemplo);
                      cuadro.current?.focus();
                    }}
                  >
                    {nombre}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {resultado.error && <AvisoError tipo={resultado.error} reintentar={() => verificar()} />}

          <div className="paso">
            <h2 className="paso__titulo">{T.verificar.paso_resultado}</h2>
            {!r && (
              <div className="espera">
                <p role="status">{resultado.cargando ? T.verificar.verificando : T.verificar.espera}</p>
                <ul>
                  {PUEDE.map(([nivel, icono, nombre, explicacion]) => (
                    <li key={nivel}>
                      <span className={`icono-estado icono-estado--chico icono-estado--${nivel}`} aria-hidden="true">{icono}</span>
                      <b>{nombre}</b>
                      <span>{explicacion}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {r && (
              <div className={resultado.cargando ? "respuesta atenuado" : "respuesta"}>
                <Resultado r={r} ref={titulo} />

                {r.oficial_cercano && (
                  <section className="bloque" aria-labelledby="titulo-oficial">
                    <h2 id="titulo-oficial">{T.verificar.oficial_titulo}</h2>
                    <p className="bloque__ayuda">{T.verificar.oficial_ayuda}</p>
                    <Cita texto={r.oficial_cercano.texto} comunicado={r.oficial_cercano.comunicado} />
                  </section>
                )}

                {!fueraDeTema && <QueHacer q={r.que_hacer} cambiarInteres={cambiarInteres} cargando={interesConsulta.cargando} />}

                <div className="compartir">
                  {!fueraDeTema && (
                    <button type="button" className="boton boton--grande compartir__boton" onClick={compartir}>
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path
                          d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      {T.verificar.compartir}
                    </button>
                  )}
                  <button
                    type="button"
                    className="boton boton--sutil"
                    onClick={() => {
                      olvidar();
                      setTexto("");
                      if (window.location.hash) window.history.replaceState({}, "", window.location.pathname);
                      cuadro.current?.focus();
                    }}
                  >
                    {T.verificar.nueva}
                  </button>
                  {copiado && (
                    <p className="compartir__copiado" role="status">
                      {T.verificar.copiado}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="revisar__oficial" aria-label={tituloOficial}>
          <h2 className="paso__titulo">{tituloOficial}</h2>
          {zona ? (
            <>
              <PanelZona estado={estado.datos} zona={zona} cambiarZona={cambiarZona} magnitudMensaje={magnitudDelMensaje(r)} />
              {estado.error && <AvisoError tipo={estado.error} reintentar={() => pedirEstado(zona, fecha || hoy())} />}
              <AvisosZona estado={estado.datos} />
              <p className="hoy__mapa">
                <Enlace href="/mapa" className="boton boton--sutil">{T.mapa.enlace_hoy}</Enlace>
                <small>{T.mapa.enlace_hoy_ayuda}</small>
              </p>
            </>
          ) : (
            <p className="revisar__nada">{T.verificar.oficial_sin_zona}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
