import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { Actualizacion, DatosMapa, Metodologia } from "../api/tipos";
import { fechaCorta, llenar, T } from "../textos";

const P = T.panorama;
const M = T.metodologia;

/** Lo que el estudio dejó anotado en la documentación: se muestra cuando los gráficos no tienen datos. */
export function Hallazgos() {
  const barra = [
    ["verde", P.r_verde, P.r_verde_n],
    ["amarillo", P.r_amarillo, P.r_amarillo_n],
    ["rojo", P.r_rojo, P.r_rojo_n],
  ];
  return (
    <section className="registrado" aria-labelledby="titulo-registrado">
      <h2 id="titulo-registrado">{P.registrado_titulo}</h2>
      <p className="registrado__nota">{P.registrado_nota}</p>
      <dl className="cifras">
        {[[P.r_notas, P.r_notas_texto], [P.r_sin, P.r_sin_texto], [P.r_eventos, P.r_eventos_texto]].map(([n, texto]) => (
          <div key={n}>
            <dt>{n}</dt>
            <dd>{texto}</dd>
          </div>
        ))}
      </dl>
      <h3>{P.r_barra}</h3>
      <div className="reparto" aria-hidden="true">
        {barra.map(([c, , n]) => <i key={c} className={`reparto--${c}`} style={{ flexGrow: Number(n) }} />)}
      </div>
      <ul className="reparto__leyenda">
        {barra.map(([c, nombre, n]) => (
          <li key={c}><i className={`reparto--${c}`} aria-hidden="true" />{nombre}: <b>{n}</b></li>
        ))}
      </ul>
      <p className="registrado__nota">{P.r_barra_nota}</p>
      <p>{P.r_youtube}</p>
      <p>{P.r_modelo}</p>
    </section>
  );
}

const corta = (iso: string) => fechaCorta(iso.slice(0, 10)).replace(/ \d{4}$/, "");

/** Cada fuente con su recorrido: cómo llega, quién la captura, dónde queda, qué se le hace y dónde se ve. */
export function ComoFunciona() {
  const [mapa, setMapa] = useState<DatosMapa | null>(null);
  const [al, setAl] = useState<Actualizacion | null>(null);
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
    if (i === 1) return al?.enfen ? llenar(plantilla, { numero: al.enfen.numero, fecha: corta(al.enfen.fecha) }) : "";
    return plantilla;
  };
  const columnas = [
    [P.col_llega, "llega"], [P.col_captura, "captura"], [P.col_queda, "queda"],
    [P.col_proceso, "proceso"], [P.col_pantalla, "pantalla"], [P.col_cada, "cada"],
  ] as const;
  return (
    <section className="registrado" id="como" aria-labelledby="titulo-como">
      <h2 id="titulo-como">{P.como_titulo}</h2>
      <ol className="fuentes">
        {P.fuentes.map((f, i) => (
          <li key={f.nombre}>
            <h3>{f.nombre}</h3>
            {vivo(i, f.dato) && <p className="fuentes__dato">{vivo(i, f.dato)}</p>}
            <dl>
              {columnas.map(([rotulo, k]) => (
                <div key={k}>
                  <dt>{rotulo}</dt>
                  <dd className={k === "captura" || k === "queda" ? "codigo" : undefined}>{f[k]}</dd>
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
      {tarjetas.length ? (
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
      ) : (
        <div className="tabla-pruebas" role="region" aria-labelledby="titulo-pruebas" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{M.col_parte}</th>
                <th scope="col">{M.col_resultado}</th>
                <th scope="col">{M.col_pide}</th>
                <th scope="col">{M.pasa}</th>
              </tr>
            </thead>
            <tbody>
              {M.pruebas.map(([parte, resultado, pide, pasa]) => (
                <tr key={parte}>
                  <th scope="row">{parte}</th>
                  <td>{resultado}</td>
                  <td>{pide}</td>
                  <td className={pasa === "si" ? "ok" : "no"}>{pasa === "si" ? M.pasa : M.no_pasa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
