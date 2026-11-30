import { T } from "../textos";

export type Seccion = "verificar" | "preguntar" | "estudio" | "metodo";

/** El encabezado de cada pantalla: para qué sirve y qué no hace. */
export function Proposito({ seccion }: { seccion: Seccion }) {
  const t = (k: "titulo" | "para" | "limite") => T.proposito[`${seccion}_${k}`];
  return (
    <header className="proposito">
      <h1>{t("titulo")}</h1>
      <p className="proposito__para">{t("para")}</p>
      <p className="proposito__limite">{t("limite")}</p>
    </header>
  );
}
