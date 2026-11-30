import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, enlaceSeguro, type TipoError } from "../api/cliente";
import type { AvisoMapa, DatosMapa, Estado, FuenteMapa, Sismo } from "../api/tipos";
import { irA } from "../App";
import { AvisoError } from "../componentes/Aviso";
import { nivelDeMagnitud } from "../componentes/Regla";
import "../estilos/sala.css";
import { guardado } from "../ganchos";
import {
  avisosDelDia, buscarLugares, consejos, cuantosDias, diaMas, diasDesde, frase, type Lugar, macroregionDe, NIVEL_AVISO,
  nivelEn, NOMBRE_NIVEL, PELIGROS, repartoNiveles, SISMO_FUERTE, sismosCerca, tieneZona, titulo,
} from "../mapa/datos";
import { type Coleccion, VERSION_MAPA } from "../mapa/geometria";
import { type Base, MapaPeru } from "../mapa/MapaPeru";
import { fechaCorta, llenar, T } from "../textos";

const M = T.mapa;
const SIN_ZONA: Coleccion = { features: [] };
const ESTADOS = ["no_activo", "vigilancia", "alerta"] as const;
const ICONOS: Record<string, string> = {
  calor: "M12 8a4 4 0 100 8 4 4 0 000-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5",
  lluvias: "M7 14a4 4 0 01.5-8 5 5 0 019.500 1.500A3.300 3.300 0 0117 14M8 17l-1 4M13 17l-1 4M18 17l-1 4",
  viento: "M3 9h11a3 3 0 10-3-3M3 14h15a3 3 0 11-3 3M3 19h7",
  frio: "M12 2v20M3.500 7l17 10M20.500 7l-17 10",
  oleaje: "M2 10c3-4 5-4 8 0s5 4 8 0l4-2M2 17c3-4 5-4 8 0s5 4 8 0l4-2",
  otro: "M12 8v.1M12 11v6",
};
const FUENTES: [FuenteMapa, string, string][] = [
  ["avisos", M.fuente_avisos, "https://www.senamhi.gob.pe/?p=aviso-meteorologico"],
  ["zonas", M.fuente_zonas, "https://idesep.senamhi.gob.pe/portalidesep/"],
  ["notas", M.fuente_notas, "https://www.gob.pe/institucion/indeci/noticias"],
  ["sismos", M.fuente_sismos, "https://earthquake.usgs.gov/earthquakes/map/"],
];

// cada zona se pide una vez; al cambiar de día ya está en memoria
const enMemoria = new Map<string, Promise<Coleccion>>();
function pedirZona(clave: string, version: string): Promise<Coleccion> {
  const id = `${clave}@${version}`;
  let p = enMemoria.get(id);
  if (!p) {
    p = api.zona(clave, version);
    p.catch(() => enMemoria.delete(id));
    enMemoria.set(id, p);
  }
  return p;
}

const nombrePeligro = (p: string) => (M as Record<string, string>)[p] ?? p;
const nombreNivel = (n: number) => T.verificar[`nivel_${NOMBRE_NIVEL[n]}` as "nivel_rojo"];
const hora = (iso: string) => `${fechaCorta(iso.slice(0, 10))}, ${iso.slice(11, 16)}`;
const corta = (iso: string) => fechaCorta(iso.slice(0, 10)).replace(/ \d{4}$/, "");
const cuentaAvisos = (n: number) => (n === 1 ? M.un_aviso : llenar(M.n_avisos, { n }));

function Icono({ p }: { p: string }) {
  return (
    <svg className="sala__icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICONOS[p] ?? ICONOS.otro} />
    </svg>
  );
}

function Fuera({ url, children }: { url: string; children: ReactNode }) {
  const seguro = enlaceSeguro(url);
  return seguro ? (
    <a href={seguro} target="_blank" rel="noopener noreferrer">
      {children}
      <span aria-hidden="true">{"\u00a0↗"}</span>
    </a>
  ) : (
    <>{children}</>
  );
}

function diaTexto(d: DatosMapa, i: number): string {
  if (i === 0) return M.hoy;
  if (i === 1) return M.manana;
  const t = new Intl.DateTimeFormat("es", { weekday: "long", timeZone: "UTC" }).format(new Date(`${diaMas(d.ahora, i)}T00:00:00Z`));
  return t[0].toUpperCase() + t.slice(1);
}

interface Cargado {
  datos: DatosMapa;
  base: Base;
  lugares: Lugar[];
}

async function archivo<X>(ruta: string): Promise<X> {
  const r = await fetch(`${ruta}?v=${VERSION_MAPA}`, { credentials: "omit" });
  if (!r.ok) throw new Error(ruta);
  return (await r.json()) as X;
}

export default function Sala() {
  const [cargado, setCargado] = useState<Cargado | null>(null);
  const [sinDatos, setSinDatos] = useState(false);
  const [error, setError] = useState<TipoError | null>(null);
  const cargar = useCallback(() => {
    setError(null);
    Promise.all([api.mapa(), archivo<Base>("/mapa/base.json"), archivo<Lugar[]>("/mapa/lugares.json")])
      .then(([datos, base, lugares]) => (datos.disponible ? setCargado({ datos, base, lugares }) : setSinDatos(true)))
      .catch((e) => setError((e as { tipo?: TipoError }).tipo ?? "error"));
  }, []);
  useEffect(cargar, [cargar]);
  if (error) return <div className="envoltura"><AvisoError tipo={error} reintentar={cargar} /></div>;
  if (sinDatos) return <p className="envoltura sala__vacio">{M.sin_datos}</p>;
  if (!cargado) return <p className="cargando envoltura">{T.comun.cargando}</p>;
  return <Tablero {...cargado} />;
}

function Tablero({ datos: d, base, lugares }: Cargado) {
  const [peligro, setPeligro] = useState("todo");
  const [dia, setDia] = useState(0);
  const [aviso, setAviso] = useState<number | null>(null);
  const [verSismos, setVerSismos] = useState(false);
  const [dep, setDep] = useState<string | null>(null);
  const [indice, setIndice] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [abierta, setAbierta] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const [zona, setZona] = useState(SIN_ZONA);
  const [provincias, setProvincias] = useState<Record<string, Coleccion["features"]> | null>(null);
  const [estado, setEstado] = useState<Estado | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  const indicesDe = useMemo(() => {
    const m: Record<string, number[]> = {};
    lugares.forEach((l, i) => (m[l[0]] ??= []).push(i));
    return m;
  }, [lugares]);
  const dias = cuantosDias(d);
  const rango = Array.from({ length: dias }, (_, i) => i);
  const lugar = indice === null ? null : lugares[indice];
  const macro = dep ? macroregionDe(d, dep) : null;
  const ambito = useMemo(
    () => (indice !== null ? [indice] : dep ? (indicesDe[dep] ?? []) : lugares.map((_, i) => i)),
    [indice, dep, indicesDe, lugares],
  );

  // nivel de cada aviso en cada día, dentro del ámbito elegido (país, departamento o distrito)
  const matriz = useMemo(
    () => new Map(d.avisos.map((a) => [a.numero, Array.from({ length: cuantosDias(d) }, (_, i) =>
      tieneZona(d, a) ? nivelEn(d, a, i, ambito) : 0)])),
    [d, ambito],
  );
  const reparto = useMemo(() => repartoNiveles(d, avisosDelDia(d, dia, peligro), dia, ambito), [d, dia, peligro, ambito]);
  const listados = d.avisos
    .filter((a) => a.fin >= d.ahora && (peligro === "todo" || a.peligro === peligro))
    .map((a) => ({ a, niveles: matriz.get(a.numero) ?? [], sinZona: !tieneZona(d, a) }))
    .filter((x) => !dep || x.sinZona || Math.max(...x.niveles) > 0)
    .sort((x, y) => (y.niveles[dia] ?? 0) - (x.niveles[dia] ?? 0) || x.a.inicio.localeCompare(y.a.inicio));
  const nivelAqui = Math.max(0, ...listados.map((x) => x.niveles[dia] ?? 0));
  const causas = [...new Set(listados.filter((x) => nivelAqui && x.niveles[dia] === nivelAqui).map((x) => nombrePeligro(x.a.peligro).toLowerCase()))].join(", ");

  const elegir = useCallback((id: string | null, i: number | null = null) => {
    setDep(id);
    setIndice(i);
    setAviso(null);
    if (!id) setBusca("");
  }, []);

  const textoDe = (id: string) => {
    const n = avisosDelDia(d, dia, peligro).filter((a) => aviso === null || a.numero === aviso)
      .map((a) => [a, nivelEn(d, a, dia, indicesDe[id] ?? [])] as const).filter(([, x]) => x);
    return n.map(([a, x]) => `${nombrePeligro(a.peligro)}: ${nombreNivel(x).toLowerCase()}`).join(", ") || M.sin_avisos_dia;
  };

  useEffect(() => {
    let vigente = true;
    if (aviso === null && !avisosDelDia(d, dia, peligro).length) {
      setZona(SIN_ZONA);
      return;
    }
    pedirZona(`${aviso === null ? peligro : `aviso-${aviso}`}_${diaMas(d.ahora, dia)}`, d.actualizado)
      .then((z) => vigente && setZona(z), () => vigente && setZona(SIN_ZONA));
    const otros = window.setTimeout(() => {
      for (let i = 0; i < dias; i++) {
        if (avisosDelDia(d, i, peligro).length) pedirZona(`${peligro}_${diaMas(d.ahora, i)}`, d.actualizado).catch(() => undefined);
      }
    }, 300);
    return () => {
      vigente = false;
      window.clearTimeout(otros);
    };
  }, [peligro, dia, aviso, d, dias]);

  useEffect(() => {
    if (dep && !provincias) archivo<Record<string, Coleccion["features"]>>("/mapa/provincias.json").then(setProvincias, () => undefined);
  }, [dep, provincias]);

  // el comunicado del ENFEN es nacional: sin lugar elegido se pide con la costa norte
  useEffect(() => {
    const control = new AbortController();
    api.estado(macro ?? "costa_norte", d.ahora.slice(0, 10), control.signal).then(setEstado).catch(() => undefined);
    return () => control.abort();
  }, [macro, d]);

  const sismosMapa = useMemo(
    () => (verSismos ? d.sismos : dia === 0 ? d.sismos.filter((s) => s.magnitud >= SISMO_FUERTE && diasDesde(d, s.momento) <= 7) : []),
    [verSismos, dia, d],
  );
  const recientes = useMemo(() => new Set(d.sismos.filter((s) => diasDesde(d, s.momento) < 2).map((s) => s.id)), [d]);
  const punto = useMemo<[number, number] | null>(() => (lugar ? [lugar[4], lugar[3]] : null), [lugar]);
  const centro = (k: 3 | 4) => ambito.reduce((s, i) => s + lugares[i][k], 0) / Math.max(1, ambito.length);
  const sismos: (Sismo & { km?: number })[] = dep ? sismosCerca(d, centro(3), centro(4)) : d.sismos;

  const opciones = buscarLugares(busca, lugares);
  const abrirOpcion = (o: { dep: string; indice: number | null }) => {
    setBusca(titulo(o.indice === null ? o.dep : lugares[o.indice][2]));
    setAbierta(false);
    elegir(o.dep, o.indice);
  };
  const tocarAviso = (a: AvisoMapa, i?: number) => {
    if (i === undefined && aviso === a.numero) return setAviso(null);
    const deEse = d.zonas[String(a.numero)] ?? {};
    const destino = i ?? (deEse[diaMas(d.ahora, dia)] ? dia : rango.find((k) => deEse[diaMas(d.ahora, k)]));
    if (destino !== undefined) setDia(destino);
    setAviso(a.numero);
  };
  const irConZona = (ruta: string) => {
    if (macro) guardado.escribir("radar.zona", macro);
    irA(ruta);
  };

  const c = estado?.comunicado;
  const posicion = c ? (/alerta/i.test(c.estado) ? 2 : /vigilancia/i.test(c.estado) ? 1 : 0) : -1;
  const magnitud = nivelDeMagnitud(c?.magnitud);
  const utiles = dep ? consejos(d, dep, [...new Set(listados.map((x) => x.a.peligro))]) : [];
  const notas = d.notas.filter((x) => (!dep || x.departamentos.includes(dep)) && diasDesde(d, x.fecha) <= 7).slice(0, 4);
  const conAviso = reparto[2] + reparto[3] + reparto[4];
  const filtros = ["todo", ...PELIGROS.filter((p) => d.avisos.some((a) => a.peligro === p))];

  return (
    <div className="sala">
      {/* ------------------------------------------------ avisos */}
      <section className="sala__izq" aria-label={M.fuente_avisos}>
        <div className="sala__buscador">
          <input
            type="search" value={busca} placeholder={M.buscar} aria-label={M.buscar} autoComplete="off"
            role="combobox" aria-expanded={abierta && busca.trim().length > 1} aria-controls="sala-opciones" aria-autocomplete="list"
            aria-activedescendant={abierta && opciones[marcado] ? `sala-opcion-${marcado}` : undefined}
            onChange={(e) => {
              setBusca(e.target.value);
              setAbierta(true);
              setMarcado(0);
              if (!e.target.value && dep) elegir(null);
            }}
            onBlur={() => setAbierta(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setAbierta(false);
              else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setMarcado((m) => Math.max(0, Math.min(opciones.length - 1, m + (e.key === "ArrowDown" ? 1 : -1))));
              } else if (e.key === "Enter" && abierta && opciones[marcado]) abrirOpcion(opciones[marcado]);
            }}
          />
          {abierta && busca.trim().length > 1 && (
            <ul id="sala-opciones" role="listbox" aria-label={M.buscar}>
              {opciones.length === 0 && <li>{M.sin_lugar}</li>}
              {opciones.map((o, i) => (
                <li
                  key={`${o.dep}-${o.indice}`} id={`sala-opcion-${i}`} role="option" aria-selected={i === marcado}
                  onMouseDown={(e) => { e.preventDefault(); abrirOpcion(o); }}
                >
                  {titulo(o.indice === null ? o.dep : lugares[o.indice][2])}
                  <small>{o.indice === null ? M.departamento : `${titulo(lugares[o.indice][1])}, ${titulo(o.dep)}`}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="sala__filtros" role="group" aria-label={M.peligros}>
          {filtros.map((p) => (
            <button key={p} type="button" aria-pressed={peligro === p && aviso === null} onClick={() => { setPeligro(p); setAviso(null); }}>
              {nombrePeligro(p)}
            </button>
          ))}
        </div>
        <ul className="sala__avisos">
          {listados.length === 0 && <li className="sala__tenue">{M.sin_avisos_dia}</li>}
          {listados.map(({ a, niveles, sinZona }) => {
            const hoy = niveles[dia] ?? 0;
            const n = sinZona ? NIVEL_AVISO[a.nivel] : hoy || Math.max(...niveles);
            const activo = aviso === a.numero;
            return (
              <li key={a.numero} className={`sala__aviso sala__aviso--${n}${activo ? " sala__aviso--activo" : ""}`}>
                <button type="button" aria-pressed={activo} onClick={() => tocarAviso(a)}>
                  <Icono p={a.peligro} />
                  <span>
                    <b>{frase(a.titulo)}</b>
                    <small>{`${nombreNivel(n)} · ${corta(a.inicio)} – ${corta(a.fin)}`}</small>
                    {sinZona && <small>{M.sin_poligono}</small>}
                  </span>
                </button>
                {activo && <p>{a.texto}</p>}
                <Fuera url={a.url}>{llenar(M.ver_senamhi, { numero: a.numero })}</Fuera>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ------------------------------------------------ mapa */}
      <section className="sala__mapa" aria-label={M.titulo}>
        <MapaPeru
          base={base} provincias={(dep && provincias?.[dep]) || null} zona={zona} sismos={sismosMapa} recientes={recientes}
          departamento={dep} punto={punto} etiqueta={M.titulo} nombre={titulo} alTocar={elegir} textoDe={textoDe}
          textoSismo={(x) => [`${M.magnitud} ${x.magnitud.toFixed(1)}`, `${hora(x.momento)}, ${x.lugar}`]}
        />
        <div className="sala__leyenda">
          {[4, 3, 2].map((n) => <span key={n}><s className={`nivel--${n}`} />{nombreNivel(n)}</span>)}
          {sismosMapa.length > 0 && <span><s className="sala__circulo" />{verSismos ? M.leyenda_sismos : M.leyenda_sismo}</span>}
        </div>
        {dep && <button type="button" className="sala__peru" onClick={() => elegir(null)}>{M.todo_peru}</button>}
      </section>

      {/* ------------------------------------------------ situación */}
      <section className="sala__der" aria-label={M.situacion}>
        <div className="sala__modulo">
          <h1>{lugar ? titulo(lugar[2]) : dep ? titulo(dep) : M.peru}</h1>
          <p className="sala__tenue">{lugar ? `${titulo(lugar[1])}, ${titulo(lugar[0])} · ${diaTexto(d, dia)}` : `${diaTexto(d, dia)}, ${fechaCorta(diaMas(d.ahora, dia))}`}</p>
          {lugar ? (
            <p className={`sala__nivel sala__nivel--${nivelAqui}`}>
              <b>{nivelAqui ? nombreNivel(nivelAqui) : M.sin_nivel_dia}</b>
              {nivelAqui ? causas : null}
            </p>
          ) : (
            <>
              <p className="sala__cifra"><b>{conAviso}</b> {llenar(M.distritos_de, { total: ambito.length })}</p>
              <div className="sala__reparto" role="img" aria-label={[4, 3, 2].map((n) => `${nombreNivel(n)}: ${reparto[n as 2]}`).join(", ")}>
                {[4, 3, 2, 0].map((n) => reparto[n as 2] > 0 && <i key={n} className={`nivel--${n}`} style={{ flexGrow: reparto[n as 2] }} />)}
              </div>
              <dl className="sala__cuentas">
                {[4, 3, 2].map((n) => <div key={n}><dt><s className={`nivel--${n}`} />{nombreNivel(n)}</dt><dd>{reparto[n as 2]}</dd></div>)}
              </dl>
            </>
          )}
        </div>

        <div className="sala__modulo">
          <h2>{M.nino}</h2>
          {dep && !macro ? <p className="sala__tenue">{M.nino_fuera}</p> : c ? (
            <>
              <ol className="sala__estados">
                {ESTADOS.map((e, i) => <li key={e} aria-current={i === posicion ? "true" : undefined}>{T.estados[e]}</li>)}
              </ol>
              <div className="sala__magnitud">
                <span>{M.magnitud_prevista}</span>
                <b>{c.magnitud ? frase(c.magnitud) : "–"}</b>
                <div aria-hidden="true">{T.magnitudes.map((x, i) => <i key={x} className={magnitud !== null && i <= magnitud ? "lleno" : undefined} />)}</div>
              </div>
              <p><Fuera url={c.url}>{llenar(M.comunicado, { numero: c.numero })}</Fuera> <span className="sala__tenue">{corta(c.fecha)}</span></p>
            </>
          ) : null}
          <div className="sala__acciones">
            <button type="button" onClick={() => irConZona("/")}>{M.comparar}</button>
            <button type="button" onClick={() => irConZona("/preguntar")}>{M.preguntar}</button>
          </div>
        </div>

        {dep && (
          <div className="sala__modulo">
            <h2>{M.que_hacer}</h2>
            {utiles.length === 0 ? <p className="sala__tenue">{M.sin_que_hacer}</p> : (
              <ul className="sala__lista">
                {utiles.map((x) => <li key={x.texto}><b>{nombrePeligro(x.peligro)}.</b> {x.texto} <Fuera url={x.url}>{M.indeci}</Fuera></li>)}
              </ul>
            )}
          </div>
        )}

        <div className="sala__modulo">
          <div className="sala__fila">
            <h2>{dep ? M.sismos_cerca : llenar(M.sismos_titulo, { n: sismos.length })}</h2>
            <button type="button" className="sala__interruptor" aria-pressed={verSismos} onClick={() => setVerSismos(!verSismos)}>{M.en_mapa}</button>
          </div>
          {sismos.length === 0 && <p className="sala__tenue">{M.sin_sismos}</p>}
          <ul className="sala__sismos">
            {sismos.slice(0, 6).map((s) => (
              <li key={s.id} className={s.magnitud >= SISMO_FUERTE ? "fuerte" : undefined}>
                <b>{s.magnitud.toFixed(1)}</b>
                <span><Fuera url={s.url}>{s.km === undefined ? s.lugar : llenar(M.a_km, { km: Math.round(s.km) })}</Fuera></span>
                <small>{`${corta(s.momento)} ${s.momento.slice(11, 16)}`}</small>
              </li>
            ))}
          </ul>
        </div>

        {notas.length > 0 && (
          <div className="sala__modulo">
            <h2>{M.notas}</h2>
            <ul className="sala__lista">{notas.map((x) => <li key={x.url}><Fuera url={x.url}>{x.titulo}</Fuera></li>)}</ul>
          </div>
        )}

        <div className="sala__modulo sala__tenue">
          <p>{M.pie}</p>
          <p>{llenar(M.actualizado, { fecha: hora(d.actualizado) })} <button type="button" className="sala__enlace" onClick={() => dialogo.current?.showModal()}>{M.fuentes}</button></p>
        </div>
      </section>

      {/* ------------------------------------------------ cronograma */}
      <section className="sala__tiempo" aria-label={M.cronograma}>
        <table>
          <thead>
            <tr>
              <th scope="col">{M.cronograma}</th>
              {rango.map((i) => (
                <th key={i} scope="col" className={dia === i ? "elegido" : undefined}>
                  <button type="button" aria-pressed={dia === i} onClick={() => { setDia(i); setAviso(null); }}>
                    <b>{diaTexto(d, i)}</b>
                    <span>{cuentaAvisos(avisosDelDia(d, i, peligro).length)}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {listados.map(({ a, niveles }) => (
              <tr key={a.numero} className={aviso === a.numero ? "elegido" : undefined}>
                <th scope="row">{`${nombrePeligro(a.peligro)} · ${a.numero}`}</th>
                {rango.map((i) => {
                  const n = niveles[i] ?? 0;
                  return (
                    <td key={i} className={dia === i ? "elegido" : undefined}>
                      {n > 0 && <button type="button" className={`nivel--${n}`} title={`${nombreNivel(n)}, ${diaTexto(d, i)}`} aria-label={`${nombrePeligro(a.peligro)} ${a.numero}, ${diaTexto(d, i)}: ${nombreNivel(n)}`} onClick={() => tocarAviso(a, i)} />}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <dialog ref={dialogo} className="sala__dialogo" aria-labelledby="sala-fuentes">
        <h2 id="sala-fuentes">{M.fuentes}</h2>
        <p>{M.fuentes_intro}</p>
        {FUENTES.map(([id, nombre, url]) => {
          const f = d.fuentes[id];
          return (
            <p key={id}>
              <Fuera url={url}>{nombre}</Fuera><br />
              {f?.ok && llenar(M.ultima, { fecha: hora(f.ok), n: f.n })} {f?.error && llenar(M.fallo, { fecha: hora(f.error) })}
            </p>
          );
        })}
        <ul>{[M.fuentes_nivel, M.fuentes_peligro, M.fuentes_limites].map((t) => <li key={t}>{t}</li>)}</ul>
        <button type="button" onClick={() => dialogo.current?.close()}>{T.comun.cerrar}</button>
      </dialog>
    </div>
  );
}
