// Mi zona: qué avisos del Senamhi tocan tu región, provincia o distrito, y el estado de El Niño según el ENFEN.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, enlaceSeguro, type TipoError } from "../api/cliente";
import type { DatosMapa, Estado } from "../api/tipos";
import { irA } from "../App";
import { AvisoError } from "../componentes/Aviso";
import "../estilos/zona.css";
import { guardado } from "../ganchos";
import { frase, type Lugar, macroregionDe, sinTildes, titulo } from "../mapa/datos";
import { type Coleccion, VERSION_MAPA } from "../mapa/geometria";
import { type Base, MapaZona, type Provincias } from "../mapa/MapaZona";
import {
  aRuta, avisosConZona, avisosDe, deRuta, diasDe, type Eleccion, indices, type Medida, medidasDe, nivel, porRegion, regionElegida, regionesDe,
  unicos,
} from "../mapa/zona";
import { DATOS_NUEVOS } from "../componentes/Frescura";
import { llenar, T } from "../textos";

const Z = T.zona;
const LUGAR_GUARDADO = "radar.mizona";
const INICIAL: Eleccion = { dep: "PIURA", prov: "", dist: "" };
const VACIA: Coleccion = { features: [] };
const MEDIDAS: Medida[] = ["maxima", "minima", "lluvia", "viento"];
const ROTULO: Record<Medida, string> = { maxima: Z.maxima, minima: Z.minima, lluvia: Z.lluvia, viento: Z.viento_valor };
const UNIDAD: Record<Medida, string> = { maxima: " °C", minima: " °C", lluvia: " mm", viento: " km/h" };

const aviso = (n: number) => Z[`aviso_${n}` as "aviso_0"];
const corto = (n: number) => Z[`corto_${n}` as "corto_0"];
const peligro = (p: string) => (Z as Record<string, string>)[p] ?? Z.otro;
const mayus = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const fecha = (iso: string, op: Intl.DateTimeFormatOptions) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("es", { ...op, timeZone: "UTC" });
const corta = (iso: string) => fecha(iso, { day: "numeric", month: "short" });
const larga = (iso: string) => fecha(iso, { day: "numeric", month: "long" });
const valor = ([a, b]: [string, string | null], u: string) => (b ? `${a}–${b}${u}` : `${a}${u}`);

/** El cuadrito R / N / A / –. Con `leer`, el lector de pantalla oye ese texto en vez de la letra. */
function Marca({ n, leer }: { n: number; leer?: string }) {
  return (
    <>
      <span className={`marca-nivel n${n}`} aria-hidden="true">{Z[`letra_${n}` as "letra_0"]}</span>
      {leer && <span className="oculto">{leer}</span>}
    </>
  );
}

function Fuera({ url, children }: { url: string; children: React.ReactNode }) {
  const seguro = enlaceSeguro(url);
  return seguro ? <a href={seguro} target="_blank" rel="noopener noreferrer">{children}</a> : <>{children}</>;
}

async function archivo<X>(ruta: string): Promise<X> {
  const r = await fetch(`${ruta}?v=${VERSION_MAPA}`, { credentials: "omit" });
  if (!r.ok) throw new Error(ruta);
  return (await r.json()) as X;
}

interface Cargado {
  d: DatosMapa;
  base: Base;
  lugares: Lugar[];
  provincias: Provincias | null;
}

export default function MiZona() {
  const [cargado, setCargado] = useState<Cargado | null>(null);
  const [sinDatos, setSinDatos] = useState(false);
  const [error, setError] = useState<TipoError | null>(null);
  const cargar = useCallback(() => {
    setError(null);
    Promise.all([
      api.mapa(),
      archivo<Base>("/mapa/base.json"),
      archivo<Lugar[]>("/mapa/lugares.json"),
      archivo<Provincias>("/mapa/provincias.json").catch(() => null),
    ])
      .then(([d, base, lugares, provincias]) => (d.disponible ? setCargado({ d, base, lugares, provincias }) : setSinDatos(true)))
      .catch((e) => setError((e as { tipo?: TipoError }).tipo ?? "error"));
  }, []);
  useEffect(cargar, [cargar]);
  // cuando el equipo baja avisos nuevos, la pantalla se actualiza sin perder el lugar elegido
  useEffect(() => {
    window.addEventListener(DATOS_NUEVOS, cargar);
    return () => window.removeEventListener(DATOS_NUEVOS, cargar);
  }, [cargar]);
  if (error) return <div className="envoltura"><AvisoError tipo={error} reintentar={cargar} /></div>;
  if (sinDatos) return <p className="envoltura">{T.mapa.sin_datos}</p>;
  if (!cargado) return <p className="cargando envoltura">{T.comun.cargando}</p>;
  return <Tablero {...cargado} />;
}

const existe = (lugares: Lugar[], e: Eleccion) =>
  !e.dep || lugares.some((l) => l[0] === e.dep && (!e.prov || l[1] === e.prov) && (!e.dist || l[2] === e.dist));

function inicial(lugares: Lugar[]): Eleccion & { dia: number } {
  const valida = (e: Eleccion) => existe(lugares, e);
  const deLaRuta = deRuta(window.location.hash);
  if (deLaRuta && valida(deLaRuta)) return deLaRuta;
  try {
    const g = JSON.parse(guardado.leer(LUGAR_GUARDADO) ?? "null") as Eleccion | null;
    if (g && typeof g.dep === "string" && valida(g)) return { dep: g.dep, prov: g.prov ?? "", dist: g.dist ?? "", dia: 0 };
  } catch {
    /* lo guardado no se entiende: se empieza de nuevo */
  }
  return { ...INICIAL, dia: 0 };
}

function Tablero({ d, base, lugares, provincias }: Cargado) {
  const [e, setE] = useState(() => inicial(lugares));
  const [zonaCifras, setZonaCifras] = useState("");
  const [capas, setCapas] = useState<Record<string, Coleccion>>({});
  const [estado, setEstado] = useState<Estado | null | "error">(null);
  const [busca, setBusca] = useState("");
  const [marcado, setMarcado] = useState(0);
  const [abierta, setAbierta] = useState(false);
  const guia = useRef<HTMLDialogElement>(null);
  const buscador = useRef<HTMLInputElement>(null);
  const izq = useRef<HTMLElement>(null);
  const [cabecera, setCabecera] = useState<HTMLElement | null>(null);

  const DIAS = useMemo(() => diasDe(d), [d]);
  const porDia = useMemo(() => DIAS.map((x) => avisosConZona(d, x)), [d, DIAS]);
  const nombreDia = (i: number) => (i === 0 ? Z.hoy : i === 1 ? Z.manana : mayus(fecha(DIAS[i], { weekday: "long" })));
  const deLugar = useCallback((dep = "", prov = "", dist = "") => indices(lugares, dep, prov, dist), [lugares]);
  const nivelDe = useCallback((i: number) => (dep: string, prov = "", dist = "") => nivel(porDia[i], deLugar(dep, prov, dist)), [porDia, deLugar]);
  const nivelHoy = useMemo(() => nivelDe(e.dia), [nivelDe, e.dia]);

  useEffect(() => setCabecera(document.getElementById("cabecera-extra")), []);

  // las zonas de los tres días se piden una vez
  useEffect(() => {
    let vigente = true;
    DIAS.forEach((x) => {
      api.zona(`todo_${x}`, d.actualizado)
        .then((c) => vigente && setCapas((m) => ({ ...m, [x]: c })), () => vigente && setCapas((m) => ({ ...m, [x]: VACIA })));
    });
    return () => {
      vigente = false;
    };
  }, [d, DIAS]);

  // el comunicado del ENFEN es nacional: fuera de la costa que sigue la app se pide con la costa norte
  const macro = e.dep ? macroregionDe(d, e.dep) : null;
  useEffect(() => {
    const control = new AbortController();
    api.estado(macro ?? "costa_norte", d.ahora.slice(0, 10), control.signal)
      .then(setEstado)
      .catch(() => !control.signal.aborted && setEstado("error"));
    return () => control.abort();
  }, [macro, d]);

  const ir = useCallback((cambio: Partial<Eleccion & { dia: number }>, sinRuta = false) => {
    setE((previo) => {
      const nuevo = { ...previo, ...cambio };
      if (nuevo.dep !== previo.dep) setZonaCifras("");
      guardado.escribir(LUGAR_GUARDADO, JSON.stringify({ dep: nuevo.dep, prov: nuevo.prov, dist: nuevo.dist }));
      const ruta = aRuta(nuevo, nuevo.dia);
      if (!sinRuta && window.location.hash !== ruta) window.history.pushState(null, "", ruta);
      return nuevo;
    });
  }, []);
  const subir = useCallback(() => setE((x) => {
    const nuevo = x.dist ? { ...x, dist: "" } : x.prov ? { ...x, prov: "" } : x.dep ? { ...x, dep: "" } : x;
    if (nuevo !== x) {
      if (nuevo.dep !== x.dep) setZonaCifras("");
      guardado.escribir(LUGAR_GUARDADO, JSON.stringify({ dep: nuevo.dep, prov: nuevo.prov, dist: nuevo.dist }));
      window.history.pushState(null, "", aRuta(nuevo, nuevo.dia));
    }
    return nuevo;
  }), []);

  // el botón atrás del navegador vuelve al lugar anterior
  useEffect(() => {
    const alVolver = () => {
      if (window.location.pathname.replace(/\/+$/, "") !== "/mapa") return;
      const r = deRuta(window.location.hash);
      ir(r && existe(lugares, r) ? r : { ...INICIAL, dia: 0 }, true);
    };
    window.addEventListener("popstate", alVolver);
    window.addEventListener("hashchange", alVolver);
    return () => {
      window.removeEventListener("popstate", alVolver);
      window.removeEventListener("hashchange", alVolver);
    };
  }, [ir, lugares]);
  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, "", aRuta(e, e.dia));
    // solo al entrar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // tecla / para buscar y Esc para subir
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.matches?.("input, select, textarea") || guia.current?.open || document.querySelector("dialog[open]")) return;
      if (ev.key === "/") {
        ev.preventDefault();
        buscador.current?.focus();
      } else if (ev.key === "Escape") subir();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [subir]);

  // ------------------------------------------------ panel del lugar
  const ids = deLugar(e.dep, e.prov, e.dist);
  const lista = avisosDe(porDia[e.dia], ids);
  const max = lista[0]?.n ?? 0;
  const top = lista.filter((x) => x.n === max);
  const causas = [...new Set(top.map((x) => peligro(x.a.peligro)))].join(` ${Z.y} `);
  const queTocan = (i: number) => porDia[i].filter(({ z }) => ids.some((k) => Number(z.distritos[k] ?? 0) > 0));
  const cifrasDia = e.dep ? porRegion(queTocan(e.dia), DIAS[e.dia], e.dep) : {};
  const region = e.dep ? regionElegida(cifrasDia, e.dep, zonaCifras) : "Costa";
  const datos = cifrasDia[region] ?? {};
  const anunciadas = new Set(queTocan(e.dia).flatMap(({ a }) => medidasDe(a)));
  const principal = (["maxima", "lluvia", "minima", "viento"] as Medida[]).find((k) => datos[k]);
  const peligros = new Set(lista.map((x) => x.a.peligro));
  const consejos = e.dep
    ? d.notas.filter((n) => peligros.has(n.peligro) && n.departamentos.includes(e.dep))
      .flatMap((n) => n.recomendaciones.map((t) => ({ t, u: n.url })))
      .filter((c, i, todos) => todos.findIndex((o) => o.t === c.t) === i)
      .sort((x, y) => Number(/autoridades/i.test(x.t)) - Number(/autoridades/i.test(y.t)))
      .slice(0, 3)
    : [];
  const tres = DIAS.map((x, i) => {
    const z = e.dep ? (porRegion(queTocan(i), x, e.dep)[region] ?? {}) : {};
    // «a a b» solo si hay mínima y máxima; con una sola se dice cuál es
    const texto = z.minima && z.maxima
      ? llenar(Z.rango, { bajo: z.minima.valor[0], alto: z.maxima.valor[1] ?? z.maxima.valor[0] })
      : z.maxima ? llenar(Z.max_rango, { a: valor(z.maxima.valor, "") })
      : z.minima ? llenar(Z.min_rango, { a: valor(z.minima.valor, "") })
      : z.lluvia ? valor(z.lluvia.valor, UNIDAD.lluvia) : "";
    return { n: nivel(porDia[i], ids), texto };
  });
  const sitio = e.dist ? titulo(e.dist) : e.prov ? titulo(e.prov) : e.dep ? titulo(e.dep) : Z.peru;
  const tipoLugar = e.dist
    ? llenar(Z.distrito_de, { prov: titulo(e.prov), dep: titulo(e.dep) })
    : e.prov ? llenar(Z.provincia_de, { dep: titulo(e.dep) }) : e.dep ? Z.region : Z.todo_pais;

  useEffect(() => {
    izq.current?.scrollTo(0, 0);
  }, [sitio]);

  // ------------------------------------------------ lista de la derecha
  const k: keyof Eleccion = !e.dep ? "dep" : !e.prov ? "prov" : "dist";
  const valores = k === "dep" ? unicos(lugares, 0, deLugar()) : k === "prov" ? unicos(lugares, 1, deLugar(e.dep)) : unicos(lugares, 2, deLugar(e.dep, e.prov));
  const idsDe = (x: string) => (k === "dep" ? deLugar(x) : k === "prov" ? deLugar(e.dep, x) : deLugar(e.dep, e.prov, x));
  const filas = valores.map((x) => {
    const i = idsDe(x);
    return { x, n: porDia.map((dia) => nivel(dia, i)) };
  }).sort((a, b) => b.n[e.dia] - a.n[e.dia] || a.x.localeCompare(b.x));
  const tituloLista = k === "dep" ? Z.regiones : k === "prov" ? llenar(Z.provincias_de, { dep: titulo(e.dep) }) : llenar(Z.distritos_de, { prov: titulo(e.prov) });
  const marcar = (x: string, si: boolean) =>
    document.querySelectorAll(`.mapa-zona [data-${k}="${CSS.escape(x)}"]`).forEach((n) => n.classList.toggle("resalta", si));
  const elegirFila = (x: string) => ir(k === "dep" ? { dep: x, prov: "", dist: "" } : k === "prov" ? { prov: x, dist: "" } : { dist: x });

  // ------------------------------------------------ buscador
  const catalogo = useMemo(() => {
    const m = new Map<string, Eleccion & { n: string; tipo: string }>();
    for (const [dep, prov, dist] of lugares) {
      m.set(dep, { dep, prov: "", dist: "", n: dep, tipo: Z.region });
      m.set(`${dep}|${prov}`, { dep, prov, dist: "", n: prov, tipo: llenar(Z.provincia_de, { dep: titulo(dep) }) });
      m.set(`${dep}|${prov}|${dist}`, { dep, prov, dist, n: dist, tipo: llenar(Z.distrito_de, { prov: titulo(prov), dep: titulo(dep) }) });
    }
    return [...m.values()];
  }, [lugares]);
  const plano = sinTildes(busca.trim());
  const hallados = plano.length < 2 ? [] : catalogo.filter((x) => sinTildes(x.n).includes(plano))
    .sort((a, b) => Number(sinTildes(b.n).startsWith(plano)) - Number(sinTildes(a.n).startsWith(plano)) || a.n.length - b.n.length)
    .slice(0, 8);
  const mostrar = abierta && plano.length >= 2;
  const escoger = (i: number) => {
    const x = hallados[i];
    if (!x) return;
    setBusca("");
    setAbierta(false);
    buscador.current?.blur();
    ir({ dep: x.dep, prov: x.prov, dist: x.dist });
  };

  // ------------------------------------------------ El Niño
  const c = estado && estado !== "error" ? estado.comunicado : null;
  const estadoNino = c ? (/alerta/i.test(c.estado) ? T.estados.alerta : /vigilancia/i.test(c.estado) ? T.estados.vigilancia : T.estados.no_activo) : "";
  const revisar = () => {
    if (macro) guardado.escribir("radar.zona", macro);
    irA("/");
  };

  const sel = (clave: keyof Eleccion, etiqueta: string, opciones: string[], vacio: string, apagado: boolean, porque: string) => (
    <select
      aria-label={etiqueta} title={apagado ? porque : etiqueta} disabled={apagado} value={e[clave]}
      onChange={(ev) => ir(clave === "dep" ? { dep: ev.target.value, prov: "", dist: "" } : clave === "prov" ? { prov: ev.target.value, dist: "" } : { dist: ev.target.value })}
    >
      <option value="">{vacio}</option>
      {opciones.map((v) => <option key={v} value={v}>{titulo(v)}</option>)}
    </select>
  );

  return (
    <div className="mz">
      {cabecera && createPortal(
        <button type="button" className="mz-icono" aria-label={T.comun.ayuda} title={T.comun.ayuda} onClick={() => guia.current?.showModal()}>?</button>,
        cabecera,
      )}

      {/* ------------------------------------------------ lugar */}
      <section ref={izq} className="mz-izq" aria-live="polite" aria-label={sitio}>
        <div className="parte lugar">
          <h1>{sitio}</h1>
          <p>{tipoLugar}</p>
          <p className="cuando">{`${nombreDia(e.dia)}, ${larga(DIAS[e.dia])}`}</p>
          <div className="alerta">
            <Marca n={max} />
            <div>
              <b>{max ? llenar(Z.aviso_por, { aviso: aviso(max), causas }) : aviso(0)}</b>
              <span>{max ? llenar(Z.hasta, { fecha: larga(top.map((x) => x.a.fin).sort().pop() ?? "") }) : Z.otro_dia}</span>
            </div>
          </div>
          <button type="button" className="enlace" onClick={() => guia.current?.showModal()}>{Z.como_nivel}</button>
        </div>

        {max > 0 && !e.dep && <div className="parte"><p className="nota">{Z.elige_cifras}</p></div>}
        {max > 0 && e.dep && (
          <div className="parte">
            <div className="titulo">
              <h2>{Z.valores}</h2>
              <div className="zonas-sel" role="group" aria-label={Z.zona_cifras}>
                {regionesDe(e.dep).map((r) => (
                  <button key={r} type="button" aria-pressed={r === region} onClick={() => setZonaCifras(r)}>{r}</button>
                ))}
              </div>
            </div>
            <table className="medidas">
              <tbody>
                {MEDIDAS.map((m) => {
                  const x = datos[m];
                  return (
                    <tr key={m}>
                      <th scope="row">
                        {ROTULO[m]}
                        {x && <small>{llenar(Z.origen_cifra, { numero: x.aviso, zona: x.zona.charAt(0).toLowerCase() === "c" || /^(Costa|Sierra|Selva)/.test(x.zona) ? x.zona.charAt(0).toLowerCase() + x.zona.slice(1) : x.zona })}</small>}
                      </th>
                      {x ? <td className={m === principal ? "grande" : undefined}>{valor(x.valor, UNIDAD[m])}</td> : <td className="nada">{anunciadas.has(m) ? Z.sin_cifra : Z.sin_aviso_medida}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="menor">{llenar(Z.cifras_nota, { sitio })}</p>
          </div>
        )}

        <div className="parte">
          <div className="titulo"><h2>{Z.proximos}</h2></div>
          {tres.map((x, i) => (
            <button key={i} type="button" className="dia" aria-pressed={e.dia === i} onClick={() => ir({ dia: i })}>
              <b>{nombreDia(i)}<span>{corta(DIAS[i])}</span></b>
              <span className="rango">{x.n ? x.texto || (e.dep ? Z.sin_temperaturas : "") : Z.sin_avisos}</span>
              <Marca n={x.n} leer={`: ${aviso(x.n)}`} />
            </button>
          ))}
        </div>

        <div className="parte">
          {lista.length ? (
            <details key={sitio}>
              <summary>{llenar(Z.avisos_n, { n: lista.length })}</summary>
              {lista.map(({ a, n }) => (
                <article key={a.numero} className="aviso">
                  <Marca n={n} />
                  <div>
                    <b>{frase(a.titulo)}</b>
                    <Fuera url={a.url}>{llenar(Z.leer_aviso, { numero: a.numero })}</Fuera>
                  </div>
                </article>
              ))}
            </details>
          ) : <p className="nota">{llenar(Z.no_hay_avisos, { dia: nombreDia(e.dia).toLowerCase() })}</p>}
        </div>

        <div className="parte">
          {e.dep ? (
            <details>
              <summary>{Z.que_hacer}</summary>
              {consejos.length ? (
                <ul>{consejos.map((x) => <li key={x.t}>{x.t} <Fuera url={x.u}>{Z.fuente}</Fuera></li>)}</ul>
              ) : <p className="nota">{Z.sin_consejos}</p>}
            </details>
          ) : <p className="nota">{Z.elige_region}</p>}
        </div>
      </section>

      {/* ------------------------------------------------ mapa */}
      <section className="mz-centro" aria-label={Z.mapa}>
        <div className="barra">
          <div className="buscar">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg>
            <input
              ref={buscador} type="search" value={busca} placeholder={Z.buscar} aria-label={Z.buscar_etiqueta} autoComplete="off"
              role="combobox" aria-expanded={mostrar} aria-controls="mz-hallados" aria-autocomplete="list"
              aria-activedescendant={mostrar && hallados[marcado] ? `mz-hallado-${marcado}` : undefined}
              onChange={(ev) => {
                setBusca(ev.target.value);
                setMarcado(0);
                setAbierta(true);
              }}
              onFocus={() => setAbierta(true)}
              onBlur={() => setAbierta(false)}
              onKeyDown={(ev) => {
                if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
                  ev.preventDefault();
                  setMarcado((m) => Math.max(0, Math.min(hallados.length - 1, m + (ev.key === "ArrowDown" ? 1 : -1))));
                } else if (ev.key === "Enter") escoger(marcado);
                else if (ev.key === "Escape") {
                  setBusca("");
                  ev.currentTarget.blur();
                }
              }}
            />
            {mostrar && (
              <ul id="mz-hallados" role="listbox" aria-label={Z.buscar_etiqueta}>
                {hallados.length ? hallados.map((x, i) => (
                  <li
                    key={`${x.dep}|${x.prov}|${x.dist}`} id={`mz-hallado-${i}`} role="option" aria-selected={i === marcado}
                    onMouseDown={(ev) => {
                      ev.preventDefault();
                      escoger(i);
                    }}
                  >
                    <Marca n={nivel(porDia[e.dia], deLugar(x.dep, x.prov, x.dist))} />
                    <b>{titulo(x.n)}</b>
                    <small>{x.tipo}</small>
                  </li>
                )) : <li>{Z.no_encontrado}</li>}
              </ul>
            )}
          </div>
          <div className="ruta">
            {sel("dep", Z.region, unicos(lugares, 0, deLugar()), Z.todo_peru, false, "")}
            {sel("prov", Z.provincia, e.dep ? unicos(lugares, 1, deLugar(e.dep)) : [], Z.provincia, !e.dep, Z.primero_region)}
            {sel("dist", Z.distrito, e.prov ? unicos(lugares, 2, deLugar(e.dep, e.prov)) : [], Z.distrito, !e.prov, Z.primero_provincia)}
          </div>
        </div>
        <div className="mz-mapa">
          <MapaZona
            base={base} provincias={provincias} capa={capas[DIAS[e.dia]] ?? VACIA} lugares={lugares} eleccion={e}
            nivelDe={nivelHoy} nombre={titulo} elegir={ir} subir={subir}
          />
          <div className="leyenda">
            {[4, 3, 2, 0].map((n) => <span key={n}><Marca n={n} />{corto(n)}</span>)}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ lista y El Niño */}
      <section className="mz-der" aria-label={tituloLista}>
        <div className="tabla">
          <div className="encab">
            <h2>{tituloLista}</h2>
            <div className="cab">
              <span>{llenar(Z.n_lugares, { n: filas.length })}</span>
              {DIAS.map((_, i) => (
                <span key={i} className={i === e.dia ? "activo" : undefined}>
                  {i === 0 ? Z.hoy : i === 1 ? Z.manana_corto : nombreDia(i).slice(0, 3)}
                </span>
              ))}
            </div>
          </div>
          {filas.map(({ x, n }) => (
            <button
              key={x} type="button" className="fila" aria-pressed={e[k] === x}
              onClick={() => elegirFila(x)}
              onMouseEnter={() => marcar(x, true)} onMouseLeave={() => marcar(x, false)}
              onFocus={() => marcar(x, true)} onBlur={() => marcar(x, false)}
            >
              <span>{titulo(x)}</span>
              {n.map((y, i) => <i key={i} title={`${nombreDia(i)}: ${corto(y)}`}><Marca n={y} leer={`, ${nombreDia(i)}: ${corto(y)}`} /></i>)}
            </button>
          ))}
        </div>
        <div className="nino">
          <h2>{Z.nino}</h2>
          {c ? (
            <>
              <p className="estado-n">{llenar(Z.estado_nino, { estado: estadoNino })}</p>
              {c.magnitud && <p>{Z.magnitud} <b>{c.magnitud.toLowerCase()}</b></p>}
              <small>
                <Fuera url={c.url}>{llenar(Z.comunicado, { numero: c.numero, fecha: larga(c.fecha) })}</Fuera> {Z.no_es_nino}
              </small>
            </>
          ) : estado === "error" ? <small>{Z.sin_comunicado}</small> : <small>{T.comun.cargando}</small>}
          <button type="button" className="principal" onClick={revisar}>{Z.revisar}</button>
        </div>
      </section>

      <dialog ref={guia} className="mz-guia" aria-labelledby="mz-guia-t">
        <h2 id="mz-guia-t">{Z.guia_titulo}</h2>
        <p>{Z.guia_intro}</p>
        <h3>{Z.guia_umbrales}</h3>
        <table>
          <thead>
            <tr>
              <th>{Z.guia_fenomeno}</th>
              {[2, 3, 4].map((n) => <th key={n}><Marca n={n} />{`${corto(n)}: ${Z[`oficial_${n}` as "oficial_2"]}`}</th>)}
            </tr>
          </thead>
          <tbody>
            {([
              [Z.guia_lluvia, Z.p90_95, Z.p95_99, Z.p99],
              [Z.guia_calor, Z.p90_95, Z.p95_99, Z.p99],
              [Z.guia_frio, Z.p10_5, Z.p5_1, Z.p1],
              [Z.guia_viento_norte, "32", "37", "42"],
              [Z.guia_viento_centro, "34", "40", "46"],
              [Z.guia_viento_sur, "20", "24", "26"],
            ] as const).map(([q, ...r]) => <tr key={q}><th>{q}</th>{r.map((x, i) => <td key={i}>{x}</td>)}</tr>)}
          </tbody>
        </table>
        <p className="menor">
          {Z.guia_fuente} <Fuera url="https://www.senamhi.gob.pe/load/file/00711SENA-108.pdf">{Z.guia_documento}</Fuera>
        </p>
        <h3>{Z.guia_cifras_titulo}</h3>
        <p>{Z.guia_cifras}</p>
        <h3>{Z.guia_uso_titulo}</h3>
        <p>{Z.guia_uso}</p>
        <p className="menor">{Z.guia_limite}</p>
        <button type="button" className="principal" onClick={() => guia.current?.close()}>{Z.entendido}</button>
      </dialog>
    </div>
  );
}
