import { Enlace } from "../App";
import { T } from "../textos";

/** Las dos partes de «El estudio»: sus resultados y cómo se hicieron. */
export function PartesEstudio({ actual }: { actual: "panorama" | "metodologia" }) {
  return (
    <nav className="partes" aria-label={T.panorama.partes}>
      <Enlace href="/panorama" aria-current={actual === "panorama" ? "page" : undefined}>
        {T.panorama.parte_resultados}
      </Enlace>
      <Enlace href="/metodologia" aria-current={actual === "metodologia" ? "page" : undefined}>
        {T.metodologia.titulo}
      </Enlace>
    </nav>
  );
}
