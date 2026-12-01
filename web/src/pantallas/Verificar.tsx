import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { Interes, Macroregion, Resultado as R } from "../api/tipos";
import { Enlace } from "../App";
import { AvisoError } from "../componentes/Aviso";
import { Cita } from "../componentes/Cita";
import { PanelZona } from "../componentes/PanelZona";
import { QueHacer } from "../componentes/QueHacer";
import { magnitudDelMensaje, Resultado } from "../componentes/Resultado";
import { useConsulta } from "../ganchos";
import { registrar } from "../registro/registro";
import { hoy, llenar, T } from "../textos";
import { Proposito } from "../componentes/Proposito";
import { nombreDe, SelectorLugar, useLugar } from "../componentes/Lugar";
import { frase, titulo as nombreBonito } from "../mapa/datos";
import { avisosConZona, avisosDe, type Eleccion, indices } from "../mapa/zona";

// Sin `field-sizing: content` (Firefox y Safari), el cuadro crece con el texto hasta el máximo del CSS (sección 15)
function crecer(el: HTMLTextAreaElement) {
  if (CSS.supports("field-sizing", "content")) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 4}px`;
}

const LARGO_MAXIMO = 20_000;
const LARGO_ENLACE = 1500; // lo que viaja en el fragmento # del enlace compartido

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
  const { lugar, elegir, lugares, mapa, macro } = useLugar();
  // la comparación con el ENFEN es la misma en todo el país; la zona solo cambia los consejos y los avisos
  const zona: Macroregion = macro ?? "lima";
  const sitio = nombreDe(lugar);
  const [previa] = useState(() => (textoDelEnlace() ? null : memoria));
  const [texto, setTexto] = useState(() => textoDelEnlace() || previa?.texto || "");
  const [fecha, setFecha] = useState(() => previa?.fecha ?? hoy());
  const [otraFecha, setOtraFecha] = useState(() => !!previa && previa.fecha !== hoy());
  const [vacio, setVacio] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const cuadro = useRef<HTMLTextAreaElement>(null);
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
  const cambiarLugar = (e: Eleccion) => {
    olvidar();
    elegir(e);
  };

  const { ejecutar: pedirEstado } = estado;
  useEffect(() => {
    pedirEstado(zona, fecha || hoy());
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
        macroregion: macro ?? undefined,
        palabras: r.palabras,
      });
      requestAnimationFrame(() => {
        titulo.current?.scrollIntoView?.({ block: "start" }); // el resultado queda a la vista, no bajo el borde
        titulo.current?.focus({ preventScroll: true });
      });
    },
    [texto, zona, macro, fecha, resultado],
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
  const delLugar = mapa && lugares.length
    ? avisosDe(avisosConZona(mapa, hoy()), indices(lugares, lugar.dep, lugar.prov, lugar.dist))
    : null;
  const tituloOficial = (fecha || hoy()) === hoy() ? T.verificar.oficial_hoy : T.verificar.oficial_fecha;
  return (
    <div className="pantalla">
      <Proposito seccion="verificar" />
      <div className="revisar">
        <div className="revisar__principal">
          <form className="cuadro" onSubmit={verificar} noValidate aria-labelledby="titulo-mensaje">
            <div className="paso" role="group" aria-labelledby="titulo-paso-zona">
              <h2 id="titulo-paso-zona" className="paso__titulo">{T.verificar.paso_zona}</h2>
              <SelectorLugar lugar={lugar} lugares={lugares} elegir={cambiarLugar} />
              <p className="cuadro__ayuda">
                {macro ? llenar(T.verificar.en_zona, { lugar: nombreBonito(lugar.dep), zona: T.macroregiones[macro] }) : T.verificar.sin_zona}
              </p>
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

                {r.oficial_cercano && !r.oficial_cercano.texto.trim().endsWith(":") && (
                  <section className="bloque" aria-labelledby="titulo-oficial">
                    <h2 id="titulo-oficial">{T.verificar.oficial_titulo}</h2>
                    <p className="bloque__ayuda">{T.verificar.oficial_ayuda}</p>
                    <Cita texto={r.oficial_cercano.texto} comunicado={r.oficial_cercano.comunicado} />
                  </section>
                )}

                {!fueraDeTema && macro && <QueHacer q={r.que_hacer} cambiarInteres={cambiarInteres} cargando={interesConsulta.cargando} />}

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
          <PanelZona estado={estado.datos} lugar={sitio} magnitudMensaje={magnitudDelMensaje(r)} />
          {estado.error && <AvisoError tipo={estado.error} reintentar={() => pedirEstado(zona, fecha || hoy())} />}
          {(fecha || hoy()) === hoy() ? (
            <div className="avisos-lugar">
              <h3>{llenar(T.verificar.avisos_lugar, { lugar: sitio })}</h3>
              {delLugar && delLugar.length === 0 && <p className="revisar__nada">{T.verificar.sin_avisos_lugar}</p>}
              <ul>
                {delLugar?.map(({ a, n }) => (
                  <li key={a.numero}>
                    <span className={`marca-nivel n${n}`} aria-hidden="true">{T.zona[`letra_${n}` as "letra_4"]}</span>
                    <span>
                      <span className="solo-lectores">{T.zona[`aviso_${n}` as "aviso_4"]}: </span>
                      {frase(a.titulo)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <p className="revisar__nada">{T.verificar.avisos_solo_hoy}</p>}
          <p className="hoy__mapa">
            <Enlace href="/mapa" className="boton boton--sutil">
              {llenar(T.verificar.ver_en_mapa, { lugar: sitio })}
            </Enlace>
          </p>
        </aside>
      </div>
    </div>
  );
}
