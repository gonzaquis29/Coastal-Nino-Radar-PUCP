import { T } from "../textos";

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
    </section>
  );
}

export function ComoFunciona() {
  const pasos = [[M.paso_1, M.paso_1_texto], [M.paso_2, M.paso_2_texto], [M.paso_3, M.paso_3_texto], [M.paso_4, M.paso_4_texto]];
  return (
    <section className="registrado" aria-labelledby="titulo-como">
      <h2 id="titulo-como">{M.como_titulo}</h2>
      <ol className="pasos">
        {pasos.map(([titulo, texto]) => (
          <li key={titulo}>
            <b>{titulo}</b>
            <span>{texto}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PruebasRegistradas() {
  return (
    <section className="registrado" aria-labelledby="titulo-pruebas">
      <h2 id="titulo-pruebas">{M.registrado_titulo}</h2>
      <p className="registrado__nota">{M.registrado_nota}</p>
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
    </section>
  );
}
