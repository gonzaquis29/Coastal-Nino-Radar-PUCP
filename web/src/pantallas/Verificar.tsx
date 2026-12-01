import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api, enlaceSeguro } from "../api/cliente";
import { MAGNITUDES } from "../graficos/comun";
import type { Interes, Macroregion, Resultado as R } from "../api/tipos";
import { AvisoError } from "../componentes/Aviso";
import { Cita } from "../componentes/Cita";
import { QueHacer } from "../componentes/QueHacer";
import { datoPrincipal, Resultado } from "../componentes/Resultado";
import { useConsulta } from "../ganchos";
import { registrar } from "../registro/registro";
import { hoy, llenar, T } from "../textos";
import { Proposito } from "../componentes/Proposito";
import { nombreDe, SelectorLugar, useLugar } from "../componentes/Lugar";
import { macroregionDe, titulo as nombreBonito } from "../mapa/datos";
import type { Eleccion } from "../mapa/zona";

// Sin `field-sizing: content` (Firefox y Safari), el cuadro crece con el texto hasta el máximo del CSS (sección 15)
function crecer(el: HTMLTextAreaElement) {
  if (CSS.supports("field-sizing", "content")) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 4}px`;
}

const LARGO_MAXIMO = 20_000;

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

/** Los ejemplos salen del comunicado vigente: uno repite su magnitud y otro usa una distinta. */
function ejemplosDe(magnitud: string): [string, string][] {
  const otra = MAGNITUDES.find((m) => m !== magnitud) ?? "";
  const conDato: [string, string][] = magnitud
    ? [
        [T.verificar.ejemplo_a, llenar(T.verificar.ejemplo_a_texto, { magnitud })],
        [T.verificar.ejemplo_b, llenar(T.verificar.ejemplo_b_texto, { magnitud: otra })],
      ]
    : [];
  return [...conDato, [T.verificar.ejemplo_c, T.verificar.ejemplo_c_texto]];
}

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

  /** El lugar solo cambia los consejos: si ya hay resultado, se vuelve a pedir con la zona nueva. */
  const cambiarLugar = async (e: Eleccion) => {
    elegir(e);
    const p = pedido.current;
    if (!p) return;
    interesConsulta.reiniciar();
    const nueva: Macroregion = (mapa && e.dep ? macroregionDe(mapa, e.dep) : null) ?? "lima";
    pedido.current = { ...p, zona: nueva };
    await resultado.ejecutar(p.texto, nueva, p.fecha);
  };

  const r = resultado.datos;
  const principal = r?.tipo === "datos" ? datoPrincipal(r) : null;
  const c = estado.datos?.comunicado;
  const enlace = enlaceSeguro(c?.url);
  return (
    <div className="pantalla pantalla--centro">
      <Proposito seccion="verificar" />

      <section className="oficial-hoy" aria-label={(fecha || hoy()) === hoy() ? T.verificar.oficial_hoy : T.verificar.oficial_fecha}>
        <h2>{(fecha || hoy()) === hoy() ? T.verificar.oficial_hoy : T.verificar.oficial_fecha}</h2>
        {c ? (
          <dl>
            <div><dt>{T.verificar.dato_estado}</dt><dd>{c.estado}</dd></div>
            {c.magnitud && <div><dt>{T.verificar.dato_magnitud}</dt><dd>{c.magnitud}</dd></div>}
            {c.plazo && <div><dt>{T.verificar.dato_plazo}</dt><dd>{c.plazo}</dd></div>}
            <div>
              <dt>{T.verificar.dato_fuente}</dt>
              <dd>
                {enlace ? (
                  <a href={enlace} target="_blank" rel="noopener noreferrer">{llenar(T.comun.comunicado, { numero: c.numero, fecha: c.fecha_texto })}</a>
                ) : llenar(T.comun.comunicado, { numero: c.numero, fecha: c.fecha_texto })}
              </dd>
            </div>
          </dl>
        ) : <p>{estado.datos ? T.verificar.sin_comunicado : T.comun.cargando}</p>}
      </section>
      {estado.error && <AvisoError tipo={estado.error} reintentar={() => pedirEstado(zona, fecha || hoy())} />}

      <form className="cuadro" onSubmit={verificar} noValidate aria-label={T.proposito.verificar_titulo}>
        <label htmlFor="texto" className="solo-lectores">
          {T.verificar.cuadro}
        </label>
        <textarea
          id="texto"
          ref={cuadro}
          value={texto}
          maxLength={LARGO_MAXIMO}
          rows={4}
          placeholder={T.verificar.cuadro}
          aria-describedby={vacio ? idAyuda : undefined}
          aria-invalid={vacio || undefined}
          onChange={(e) => {
            setTexto(e.target.value);
            if (vacio) setVacio(false);
            if (resultado.datos || resultado.cargando) olvidar();
            crecer(e.target);
          }}
        />
        {vacio && <p id={idAyuda} className="cuadro__ayuda cuadro__ayuda--error">{T.verificar.vacio}</p>}
        <div className="cuadro__acciones">
          <button type="submit" className="boton boton--grande" disabled={resultado.cargando}>
            {resultado.cargando ? T.verificar.verificando : T.verificar.boton}
          </button>
          <div className="ejemplos-mensaje" role="group" aria-label={T.verificar.probar}>
            <span aria-hidden="true">{T.verificar.probar}</span>
            {ejemplosDe(c?.magnitud?.toLowerCase() ?? "").map(([nombre, ejemplo]) => (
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
          <button type="button" className="enlace-boton cuadro__antiguo" onClick={() => setOtraFecha(true)}>
            {T.verificar.otra_fecha}
          </button>
        )}
      </form>

      {resultado.error && <AvisoError tipo={resultado.error} reintentar={() => verificar()} />}

      {r && (
        <div className={resultado.cargando ? "respuesta atenuado" : "respuesta"}>
          <Resultado r={r} ref={titulo} />

          {principal?.oficial.cita && (
            <section className="bloque frase-oficial" aria-labelledby="titulo-oficial">
              <h2 id="titulo-oficial">{T.verificar.frase_oficial}</h2>
              <Cita texto={principal.oficial.cita.cita} comunicado={principal.oficial.comunicado} />
            </section>
          )}
          {r.tipo !== "datos" && r.oficial_cercano && !r.oficial_cercano.texto.trim().endsWith(":") && (
            <section className="bloque" aria-labelledby="titulo-oficial">
              <h2 id="titulo-oficial">{T.verificar.oficial_titulo}</h2>
              <p className="bloque__ayuda">{T.verificar.oficial_ayuda}</p>
              <Cita texto={r.oficial_cercano.texto} comunicado={r.oficial_cercano.comunicado} />
            </section>
          )}

          {r.tipo !== "fuera_de_tema" && (
            <details className="plegado">
              <summary>{lugar.dep ? llenar(T.verificar.consejos_para, { lugar: sitio }) : T.verificar.consejos_tu_zona}</summary>
              <SelectorLugar lugar={lugar} lugares={lugares} elegir={cambiarLugar} />
              <p className="cuadro__ayuda">
                {macro ? llenar(T.verificar.en_zona, { lugar: nombreBonito(lugar.dep), zona: T.macroregiones[macro] }) : T.verificar.sin_zona}
              </p>
              {macro && <QueHacer q={r.que_hacer} cambiarInteres={cambiarInteres} cargando={interesConsulta.cargando} />}
            </details>
          )}

          <button
            type="button"
            className="enlace-boton"
            onClick={() => {
              olvidar();
              setTexto("");
              if (window.location.hash) window.history.replaceState({}, "", window.location.pathname);
              cuadro.current?.focus();
            }}
          >
            {T.verificar.borrar}
          </button>
        </div>
      )}
    </div>
  );
}
