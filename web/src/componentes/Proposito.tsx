import { T } from "../textos";

export type Seccion = "verificar" | "preguntar" | "estudio";

/** El encabezado de cada pantalla: su nombre y una frase con para qué sirve. */
export function Proposito({ seccion }: { seccion: Seccion }) {
  return (
    <header className="proposito">
      <h1>{T.proposito[`${seccion}_titulo`]}</h1>
      <p className="proposito__para">{T.proposito[`${seccion}_para`]}</p>
    </header>
  );
}
