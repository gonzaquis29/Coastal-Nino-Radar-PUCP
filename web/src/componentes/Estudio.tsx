import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Actualizacion, DatosMapa, Metodologia, Resumen } from "../api/tipos";
import { fechaCorta, llenar, T } from "../textos";

const P = T.panorama;
const M = T.metodologia;

/** Lo que deja `python -m radar.app.resumen`; null mientras llega. */
function useResumen() {
  const [r, setR] = useState<Resumen | null>(null);
  useEffect(() => {
    let vigente = true;
    api.resumen().then((d) => vigente && setR(d), () => undefined);
    return () => {
      vigente = false;
    };
  }, []);
  return r;
}

/** Las cifras del estudio: cada una con el archivo del que sale o el comando que falta ejecutar. */
export function Cifras() {
  const r = useResumen();
  const cifras = r?.cifras ?? [];
  const halladas = cifras.filter((c) => c.valor !== null);
  const sinDatos = cifras.filter((c) => c.valor === null);
  const barra = r?.reparto
    ? ([["verde", P.r_verde], ["amarillo", P.r_amarillo], ["rojo", P.r_rojo]] as const).map(
        ([c, nombre]) => [c, nombre, r.reparto![c]] as const,
      )
    : [];
  return (
    <section className="registrado" aria-labelledby="titulo-cifras">
      <h2 id="titulo-cifras">{P.cifras_titulo}</h2>
      <p className="registrado__nota">
        {cifras.length ? llenar(P.cifras_generadas, { fecha: fechaCorta(r!.generado.slice(0, 10)) }) : P.sin_resumen}
      </p>
      {halladas.length > 0 && (
        <div className="tabla-pruebas" role="region" aria-labelledby="titulo-cifras" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{P.col_cifra}</th>
                <th scope="col">{P.col_valor}</th>
                <th scope="col">{P.col_sale}</th>
              </tr>
            </thead>
            <tbody>
              {halladas.map((c) => (
                <tr key={c.id}>
                  <th scope="row">{c.nombre}</th>
                  <td>
                    <b className="cifra">{c.valor}</b> {c.detalle}
                  </td>
                  <td className="codigo">{c.archivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sinDatos.length > 0 && (
        <details className="plegado" open={!halladas.length}>
          <summary>{llenar(P.cifras_sin_datos, { n: sinDatos.length })}</summary>
          <div className="tabla-pruebas" role="region" aria-label={P.col_comando} tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{P.col_cifra}</th>
                  <th scope="col">{P.col_comando}</th>
                </tr>
              </thead>
              <tbody>
                {sinDatos.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.nombre}</th>
                    <td className="codigo">{c.comando}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {barra.length > 0 && (
        <>
          <h3>{P.r_barra}</h3>
          <div className="reparto" aria-hidden="true">
            {barra.map(([c, , n]) => <i key={c} className={`reparto--${c}`} style={{ flexGrow: n }} />)}
          </div>
          <ul className="reparto__leyenda">
            {barra.map(([c, nombre, n]) => (
              <li key={c}><i className={`reparto--${c}`} aria-hidden="true" />{nombre}: <b>{n}</b></li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const corta = (iso: string) => fechaCorta(iso.slice(0, 10)).replace(/ \d{4}$/, "");

/** Cada fuente con su recorrido: cómo llega, quién la captura, dónde queda, qué se le hace y dónde se ve. */
export function ComoFunciona() {
  const [mapa, setMapa] = useState<DatosMapa | null>(null);
  const [al, setAl] = useState<Actualizacion | null>(null);
  const resumen = useResumen();
  useEffect(() => {
    let vigente = true;
    api.mapa().then((d) => vigente && d?.disponible && setMapa(d), () => undefined);
    api.actualizacion().then((a) => vigente && a?.enfen && setAl(a), () => undefined);
    return () => {
      vigente = false;
    };
  }, []);
  // lo que se sabe en vivo; si todavía no llegó, esa línea no se muestra
  const vivo = (i: number, plantilla: string): string => {
    if (i === 0) {
      const a = al?.actualizado;
      const n = mapa?.fuentes.avisos?.n;
      return a && n !== undefined ? llenar(plantilla, { avisos: n, fecha: corta(a), hora: a.slice(11, 16) }) : "";
    }
    if (i === 1) {
      if (!al?.enfen) return "";
      const base = llenar(plantilla, { numero: al.enfen.numero, fecha: corta(al.enfen.fecha) });
      const revisado = al.pasos?.enfen?.ok;
      return revisado ? `${base}. ${llenar(P.revisado, { hora: revisado.slice(11, 16) })}` : base;
    }
    // noticias y YouTube: las cifras del resumen o, si faltan, el comando que las genera
    if (!resumen) return "";
    const claves = i === 2 ? ["leidas", "nino"] : ["videos"];
    const halladas = claves.map((k) => resumen.cifras?.find((c) => c.id === k));
    const sin = halladas.find((c) => !c || c.valor === null);
    if (sin !== undefined || halladas.includes(undefined)) {
      return llenar(P.sin_dato, { comando: sin?.comando ?? "python -m radar.app.resumen" });
    }
    return llenar(plantilla, Object.fromEntries(halladas.map((c) => [c!.id, c!.valor!])));
  };
  const columnas = [
    [P.col_llega, "llega"], [P.col_captura, "captura"], [P.col_queda, "queda"],
    [P.col_proceso, "proceso"], [P.col_pantalla, "pantalla"], [P.col_cada, "cada"],
  ] as const;
  return (
    <section className="registrado" id="como" aria-labelledby="titulo-como">
      <h2 id="titulo-como">{P.como_titulo}</h2>
      {al && <p className="registrado__nota">{llenar(P.auto_nota, { minutos: al.minutos, horas: al.horas })}</p>}
      <ol className="fuentes">
        {P.fuentes.map((f, i) => (
          <li key={f.nombre}>
            <h3>
              {f.nombre} <span className={`modo modo--${f.modo}`}>{f.modo === "auto" ? P.modo_auto : P.modo_manual}</span>
            </h3>
            {vivo(i, f.dato) && (
              <p className={vivo(i, f.dato).startsWith(P.sin_dato.split("{")[0]) ? "fuentes__dato falta" : "fuentes__dato"}>
                {vivo(i, f.dato)}
              </p>
            )}
            <dl>
              {columnas.map(([rotulo, k]) => (
                <div key={k}>
                  <dt>{rotulo}</dt>
                  <dd className={k === "captura" || k === "queda" ? "codigo" : undefined}>
                    {/* la frecuencia la dice la configuración de la app */}
                    {f[k].includes("{") ? (al ? llenar(f[k], { minutos: al.minutos, horas: al.horas }) : "…") : f[k]}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ol>
      <h3>{P.mensaje_titulo}</h3>
      <ol className="pasos">
        {P.mensaje_pasos.map(([titulo, texto, modulo]) => (
          <li key={titulo}>
            <b>{titulo}</b>
            <span>{texto}</span>
            <code>{modulo}</code>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Los criterios de validación: los calculados en este equipo y, si no están, los anotados en la documentación. */
export function Pruebas() {
  const [d, setD] = useState<Metodologia | null>(null);
  useEffect(() => {
    let vigente = true;
    api.metodologia().then((m) => vigente && setD(m), () => undefined);
    return () => {
      vigente = false;
    };
  }, []);
  const tarjetas = d?.tarjetas ?? [];
  return (
    <section className="registrado" id="pruebas" aria-labelledby="titulo-pruebas">
      <h2 id="titulo-pruebas">{M.registrado_titulo}</h2>
      <p className="registrado__nota">{M.registrado_nota}</p>
      {tarjetas.length > 0 && (
        <ul className="validacion">
          {tarjetas.map((t) => (
            <li key={t.titulo} className={t.pasa ? "pasa" : "no-pasa"}>
              <details>
                <summary>
                  <span className={`validacion__estado ${t.pasa ? "pasa" : "no-pasa"}`}>
                    <span aria-hidden="true">{t.pasa ? "✓" : "–"}</span>
                    {t.pasa ? M.pasa : M.no_pasa}
                  </span>
                  <span className="validacion__titulo">
                    <strong>{t.titulo}</strong>
                    <span>{t.que_mide}</span>
                  </span>
                  <span className="validacion__cuenta">{llenar(M.pasan, { pasan: t.pasan, total: t.total })}</span>
                </summary>
                <div className="tabla">
                  <table>
                    <caption className="solo-lectores">{t.titulo}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{M.criterio}</th>
                        <th scope="col" className="num">{M.valor}</th>
                        <th scope="col" className="num">{M.umbral}</th>
                        <th scope="col">{M.pasa}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {t.criterios.map((c) => (
                        <tr key={c.criterio}>
                          <td>{c.criterio}</td>
                          <td className="num">{c.valor}</td>
                          <td className="num">{c.umbral}</td>
                          <td>{c.pasa ? M.pasa : M.no_pasa}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      {!!d?.faltan?.length && (
        <details className="plegado" open={!tarjetas.length}>
          <summary>{llenar(M.sin_resultados, { n: d.faltan.length })}</summary>
          <div className="tabla-pruebas" role="region" aria-labelledby="titulo-pruebas" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{M.col_parte}</th>
                  <th scope="col">{M.col_comando}</th>
                </tr>
              </thead>
              <tbody>
                {d.faltan.map((f) => (
                  <tr key={f.titulo}>
                    <th scope="row">{f.titulo}</th>
                    <td className="codigo">{f.comando}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {!!d?.limitaciones?.length && (
        <details className="plegado">
          <summary>{M.limitaciones}</summary>
          <ul>
            {d.limitaciones.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
