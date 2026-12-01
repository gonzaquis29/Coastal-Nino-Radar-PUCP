import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { GlosarioProvider, useGlosario } from "./componentes/Glosario";
import { Marca } from "./componentes/Marca";
import { Frescura } from "./componentes/Frescura";
import Preguntar from "./pantallas/Preguntar";
import Verificar from "./pantallas/Verificar";
import { type Pantalla, vista } from "./registro/registro";
import { T } from "./textos";

// Los gráficos solo se descargan al abrir el Panorama o Metodología (D12, U4)
const Mapa = lazy(() => import("./pantallas/MiZona"));
const Panorama = lazy(() => import("./pantallas/Panorama"));
const Metodologia = lazy(() => import("./pantallas/Metodologia"));

const RUTAS: Record<string, Pantalla> = {
  "/": "verificar",
  "/mapa": "mapa",
  "/preguntar": "preguntar",
  "/panorama": "panorama",
  "/metodologia": "metodologia",
};
const TITULOS: Record<Pantalla, string> = {
  verificar: T.verificar.titulo,
  mapa: T.zona.titulo,
  preguntar: T.preguntar.titulo,
  panorama: T.panorama.titulo,
  metodologia: T.metodologia.titulo,
};

const pantallaDe = (ruta: string): Pantalla => RUTAS[ruta.replace(/\/+$/, "") || "/"] ?? "verificar";

export function irA(ruta: string) {
  if (ruta === window.location.pathname) return;
  window.history.pushState({}, "", ruta);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Un enlace interno que no recarga la página. */
export function Enlace(props: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { href, onClick, ...resto } = props;
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        irA(href);
      }}
      {...resto}
    />
  );
}

/** La ayuda de la cabecera: abre el glosario en «¿Qué es el ENFEN?» (Mi zona pone la suya). */
function BotonGlosario() {
  const abrir = useGlosario();
  return (
    <button
      type="button" className="icono-ayuda" aria-haspopup="dialog" aria-label={T.comun.nav_glosario} title={T.comun.nav_glosario}
      onClick={() => abrir("enfen")}
    >
      ?
    </button>
  );
}

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>(() => pantallaDe(window.location.pathname));
  const principal = useRef<HTMLElement>(null);
  const primera = useRef(true);

  const alCambiar = useCallback(() => setPantalla(pantallaDe(window.location.pathname)), []);
  useEffect(() => {
    window.addEventListener("popstate", alCambiar);
    return () => window.removeEventListener("popstate", alCambiar);
  }, [alCambiar]);

  // diseño sobrio aprobado el 30-nov: solo claro
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", "light");
  }, []);

  useEffect(() => {
    vista(pantalla);
    document.title = pantalla === "verificar" ? T.comun.marca : `${TITULOS[pantalla]} · ${T.comun.marca}`;
    if (primera.current) {
      primera.current = false;
      return;
    }
    window.scrollTo(0, 0);
    principal.current?.focus(); // quien usa lector de pantalla oye la pantalla nueva
  }, [pantalla]);

  const nav: [string, Pantalla, string][] = [
    ["/mapa", "mapa", T.comun.nav_mapa],
    ["/", "verificar", T.comun.nav_verificar],
    ["/preguntar", "preguntar", T.comun.nav_preguntar],
    ["/panorama", "panorama", T.comun.nav_panorama],
  ];

  return (
    <GlosarioProvider>
      <a className="saltar" href="#contenido">
        {T.comun.saltar}
      </a>
      <header className="cabecera">
        <div className="cabecera__fila">
          <Enlace href="/" className="marca" aria-label={T.comun.marca}>
            <Marca />
            <span className="marca__texto">{T.comun.marca}</span>
            <span className="marca__corta" aria-hidden="true">
              {T.comun.marca_corta}
            </span>
          </Enlace>
          <nav className="nav" aria-label={T.comun.nav_principal}>
            {nav.map(([ruta, id, texto]) => (
              <Enlace key={id} href={ruta} aria-current={pantalla === id || (id === "panorama" && pantalla === "metodologia") ? "page" : undefined}>
                {texto}
              </Enlace>
            ))}
          </nav>
          <Frescura />
          <div className="cabecera__extra" id="cabecera-extra">
            {pantalla !== "mapa" && <BotonGlosario />}
          </div>
        </div>
      </header>
      <main id="contenido" ref={principal} tabIndex={-1} aria-label={TITULOS[pantalla]}>
        {pantalla === "verificar" && <Verificar />}
        {pantalla === "preguntar" && <Preguntar />}
        <Suspense fallback={<p className="cargando envoltura">{T.comun.cargando}</p>}>
          {pantalla === "mapa" && <Mapa />}
          {pantalla === "panorama" && <Panorama />}
          {pantalla === "metodologia" && <Metodologia />}
        </Suspense>
      </main>
      <footer className="pie" hidden={pantalla === "mapa"}>
        <div className="pie__fila">
          <p>{T.comun.pie}</p>
          <Enlace href="/metodologia" aria-current={pantalla === "metodologia" ? "page" : undefined}>
            {T.comun.nav_metodologia}
          </Enlace>
        </div>
      </footer>
    </GlosarioProvider>
  );
}
