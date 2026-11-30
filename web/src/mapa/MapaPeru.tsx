// El mapa en SVG: sin librerías ni recursos de fuera. El acercamiento es una transformación, no se redibuja nada.
import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { Sismo } from "../api/tipos";
import { caminoDe, type Coleccion, encuadre, type Limites, PERU, proyectar, RELIEVE, VERSION_MAPA } from "./geometria";

export interface Base {
  features: { properties: { id: string; c: [number, number]; b: Limites }; geometry: Coleccion["features"][number]["geometry"] }[];
}

interface Props {
  base: Base;
  provincias: Coleccion["features"] | null;
  zona: Coleccion;
  sismos: Sismo[];
  recientes: Set<string>;
  departamento: string | null;
  punto: [number, number] | null;
  etiqueta: string;
  nombre: (id: string) => string;
  textoDe: (id: string) => string;
  textoSismo: (s: Sismo) => [string, string];
  alTocar: (id: string) => void;
}

const LETRA = 6.6; // ancho medio de una letra del rótulo, en píxeles
const radio = (m: number) => Math.max(3.5, (m - 2.6) ** 1.6 * 2.2);

const Departamentos = memo(function Departamentos({ base, elegido, nombre, alTocar }: Pick<Props, "base" | "nombre" | "alTocar"> & { elegido: string | null }) {
  const caminos = useMemo(() => base.features.map((f) => ({ id: f.properties.id, d: caminoDe(f.geometry) })), [base]);
  return (
    <>
      {caminos.map(({ id, d }) => (
        <path
          key={id} d={d} data-dep={id} role="button" tabIndex={0} aria-label={nombre(id)} aria-pressed={id === elegido}
          className={id === elegido ? "peru__dep peru__dep--elegido" : "peru__dep"}
          onClick={() => alTocar(id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              alTocar(id);
            }
          }}
        />
      ))}
    </>
  );
});

const Zonas = memo(function Zonas({ zona }: { zona: Coleccion }) {
  return <>{zona.features.map((f, i) => <path key={i} d={caminoDe(f.geometry)} className={`peru__zona peru__zona--${f.properties.n}`} />)}</>;
});

const [RX, RY] = proyectar(RELIEVE[0], RELIEVE[3]);
const [RX2, RY2] = proyectar(RELIEVE[2], RELIEVE[1]);
const REJA = [
  ...[-90, -85, -80, -75, -70, -65].map((lon) => `M${proyectar(lon, 3.5)}L${proyectar(lon, -21.5)}`),
  ...[0, -5, -10, -15, -20].map((lat) => `M${proyectar(-92, lat)}L${proyectar(-60, lat)}`),
].join("");

const Fondo = memo(function Fondo({ base }: { base: Base }) {
  return (
    <>
      <image href={`/mapa/relieve.webp?v=${VERSION_MAPA}`} x={RX} y={RY} width={RX2 - RX} height={RY2 - RY} preserveAspectRatio="none" />
      <path className="peru__reja" d={REJA} />
      <path className="peru__tierra" d={base.features.map((f) => caminoDe(f.geometry)).join("")} />
    </>
  );
});

export function MapaPeru(p: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState<[number, number]>([0, 0]);
  const [pista, setPista] = useState<{ x: number; y: number; titulo: string; texto: string } | null>(null);

  useEffect(() => {
    const nodo = caja.current;
    if (!nodo) return;
    const medir = () => setTam([nodo.clientWidth, nodo.clientHeight]);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(nodo);
    return () => o.disconnect();
  }, []);

  const [ancho, alto] = tam;
  const limites = p.base.features.find((f) => f.properties.id === p.departamento)?.properties.b ?? PERU;
  const { k, tx, ty } = encuadre(limites, ancho, alto);
  const enPantalla = (lon: number, lat: number): [number, number] => {
    const [x, y] = proyectar(lon, lat);
    return [x * k + tx, y * k + ty];
  };

  const rotulos = useMemo(() => {
    if (!ancho) return [];
    const puestos: { x: number; y: number; w: number; id: string }[] = [];
    const orden = [...p.base.features].sort((a, b) => (b.properties.b[2] - b.properties.b[0]) - (a.properties.b[2] - a.properties.b[0]));
    for (const { properties: f } of orden) {
      if (p.departamento && (f.id !== p.departamento || p.punto)) continue;
      const w = p.nombre(f.id).length * LETRA;
      const [x, y] = enPantalla(...f.c);
      const cabe = (f.b[2] - f.b[0]) * 59 * k > w * 0.82;
      if (cabe && !puestos.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < 15)) puestos.push({ x, y, w, id: f.id });
    }
    return puestos;
    // enPantalla depende solo de k, tx y ty
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.base, p.departamento, p.punto, p.nombre, ancho, k, tx, ty]);

  function alMover(e: React.PointerEvent) {
    const r = caja.current?.getBoundingClientRect();
    const t = e.target as SVGElement;
    if (!r) return;
    const x = e.clientX - r.x;
    const y = e.clientY - r.y;
    const sismo = t.dataset.sismo ? p.sismos.find((s) => s.id === t.dataset.sismo) : undefined;
    if (sismo) {
      const [titulo, texto] = p.textoSismo(sismo);
      setPista({ x, y, titulo, texto });
    } else if (t.dataset.dep) setPista({ x, y, titulo: p.nombre(t.dataset.dep), texto: p.textoDe(t.dataset.dep) });
    else setPista(null);
  }

  return (
    <div ref={caja} className="peru" onPointerMove={alMover} onPointerLeave={() => setPista(null)}>
      {ancho > 0 && (
        <svg width={ancho} height={alto} role="group" aria-label={p.etiqueta}>
          <g className="peru__capa" style={{ transform: `translate(${tx}px, ${ty}px) scale(${k})` }}>
            <Fondo base={p.base} />
            <Zonas zona={p.zona} />
            {p.provincias && <g className="peru__provs">{p.provincias.map((f, i) => <path key={i} d={caminoDe(f.geometry)} />)}</g>}
            <Departamentos base={p.base} elegido={p.departamento} nombre={p.nombre} alTocar={p.alTocar} />
          </g>
          <g key={`${p.departamento}-${ancho}`} className="peru__marcas">
            {rotulos.map((r) => <text key={r.id} x={r.x} y={r.y} className="peru__nombre">{p.nombre(r.id)}</text>)}
            {[...p.sismos].sort((a, b) => b.magnitud - a.magnitud).map((s) => {
              const [x, y] = enPantalla(s.lon, s.lat);
              return <circle key={s.id} data-sismo={s.id} cx={x} cy={y} r={radio(s.magnitud)} className={p.recientes.has(s.id) ? "peru__sismo peru__sismo--nuevo" : "peru__sismo"} />;
            })}
            {p.punto && (() => {
              const [x, y] = enPantalla(...p.punto);
              return <path className="peru__punto" transform={`translate(${x} ${y})`} d="M0 0C-3-6-9-12-9-19a9 9 0 1118 0c0 7-6 13-9 19zM0-16a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z" />;
            })()}
          </g>
        </svg>
      )}
      {pista && (
        <div className="peru__pista" style={{ left: Math.min(pista.x + 14, ancho - 250), top: Math.min(pista.y + 14, alto - 80) }}>
          <b>{pista.titulo}</b>
          {pista.texto}
        </div>
      )}
    </div>
  );
}
