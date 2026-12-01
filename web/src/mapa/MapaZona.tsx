// El mapa de Mi zona en SVG, sin librerías ni recursos de fuera: se acerca a lo elegido cambiando el viewBox.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { T } from "../textos";
import type { Lugar } from "./datos";
import { caminoDe, type Coleccion, proyectar, RELIEVE, VERSION_MAPA } from "./geometria";
import type { Eleccion } from "./zona";

type Poligonos = number[][][][];
export interface Base {
  features: { properties: { id: string; c: [number, number] }; geometry: { type: string; coordinates: Poligonos } }[];
}
export type Provincias = Record<string, { properties: { id: string }; geometry: { type: string; coordinates: Poligonos } }[]>;

interface Props {
  base: Base;
  provincias: Provincias | null;
  capa: Coleccion;
  lugares: Lugar[];
  eleccion: Eleccion;
  nivelDe: (dep: string, prov?: string, dist?: string) => number;
  nombre: (s: string) => string;
  elegir: (cambio: Partial<Eleccion>) => void;
  subir: () => void;
}

const Z = T.zona;
const RECORTE = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const [RX, RY] = proyectar(RELIEVE[0], RELIEVE[3]);
const [RX2, RY2] = proyectar(RELIEVE[2], RELIEVE[1]);
const avisoDe = (n: number) => Z[`aviso_${n}` as "aviso_0"];

function anillo(r: number[][]): string {
  let d = "";
  for (let i = 0; i < r.length; i++) {
    const [x, y] = proyectar(r[i][0], r[i][1]);
    d += `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

function limites(polis: Poligonos): [number, number, number, number] {
  const b: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
  for (const p of polis) {
    for (const c of p[0]) {
      const [x, y] = proyectar(c[0], c[1]);
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  }
  return b;
}

const Zonas = memo(function Zonas({ capa }: { capa: Coleccion }) {
  return <>{capa.features.map((f, i) => <path key={i} className={`z${f.properties.n}`} d={caminoDe(f.geometry)} />)}</>;
});

interface Vista {
  clave: string;
  zoom: number;
  dx: number;
  dy: number;
}

export function MapaZona(p: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<SVGSVGElement>(null);
  const [[W, H], setTam] = useState<[number, number]>([0, 0]);
  const clave = `${p.eleccion.dep}|${p.eleccion.prov}|${p.eleccion.dist}`;
  const [vista, setVista] = useState<Vista>({ clave, zoom: 1, dx: 0, dy: 0 });
  const v = vista.clave === clave ? vista : { clave, zoom: 1, dx: 0, dy: 0 };
  const [pista, setPista] = useState<{ x: number; y: number; a: string; b: string } | null>(null);
  const previo = useRef<number[] | null>(null);
  const animar = useRef(false);
  const ultima = useRef(clave);
  const toque = useRef<{ x: number; y: number; dx: number; dy: number; vb: number[]; blanco: EventTarget | null; movido: boolean } | null>(null);
  const cuadro = useRef(0);

  useEffect(() => {
    const nodo = caja.current;
    if (!nodo) return;
    const medir = () => setTam([nodo.clientWidth, nodo.clientHeight]);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(nodo);
    return () => o.disconnect();
  }, []);

  const peruD = useMemo(() => p.base.features.map((f) => caminoDe(f.geometry)).join(""), [p.base]);
  const todo = useMemo(() => p.base.features.flatMap((f) => f.geometry.coordinates), [p.base]);
  const { dep, prov, dist } = p.eleccion;
  const provsDep = (dep && p.provincias?.[dep]) || [];
  const marco = useMemo(() => {
    const deProv = prov ? provsDep.filter((f) => f.properties.id === prov).flatMap((f) => f.geometry.coordinates) : [];
    if (deProv.length) return deProv;
    const d = p.base.features.find((f) => f.properties.id === dep);
    return d ? d.geometry.coordinates : todo;
  }, [prov, dep, provsDep, p.base, todo]);

  const [x0, y0, x1, y1] = useMemo(() => limites(marco), [marco]);
  const escala = Math.max(0.01, Math.min((W - 110) / (x1 - x0), (H - 130) / (y1 - y0))) * v.zoom;
  const vb = [(x0 + x1) / 2 - W / escala / 2 - v.dx, (y0 + y1) / 2 - (H - 36) / escala / 2 - v.dy, W / escala, H / escala];
  const px = (n: number) => n / escala;
  const nitidez = Math.max(0, Math.min(0.75, 1.15 - (((RX2 - RX) * escala) / 1792) * 0.32));
  const elegido = marco === todo ? "" : marco.map((x) => anillo(x[0])).join("");

  // al elegir otro lugar, el mapa viaja desde donde estaba
  useLayoutEffect(() => {
    const svg = lienzo.current;
    const desde = previo.current;
    previo.current = vb;
    const viaja = animar.current || ultima.current !== clave;
    animar.current = false;
    ultima.current = clave;
    if (!svg || !desde || !viaja || RECORTE || !W) return;
    cancelAnimationFrame(cuadro.current);
    const inicio = performance.now();
    const paso = (t: number) => {
      const a = Math.min(1, (t - inicio) / 450);
      const s = 1 - (1 - a) ** 3;
      svg.setAttribute("viewBox", vb.map((x, i) => desde[i] + (x - desde[i]) * s).join(" "));
      if (a < 1) cuadro.current = requestAnimationFrame(paso);
    };
    cuadro.current = requestAnimationFrame(paso);
    // vb cambia en cada render; lo que importa es su valor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vb.join(" ")]);
  useEffect(() => () => cancelAnimationFrame(cuadro.current), []);

  // rótulos sin encimarse: el elegido primero, luego los demás donde quepan
  const puesto: { x: number; y: number; w: number; h: number }[] = [];
  const rotulo = (texto: string, x: number, y: number, t = 12.5, fijo = false) => {
    const w = px(texto.length * t * 0.58);
    const h = px(t + 4);
    if (!fijo && puesto.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.h + h) / 2)) return null;
    puesto.push({ x, y, w, h });
    return (
      <text key={`${texto}-${x}-${y}`} className="rot" x={x} y={y} fontSize={px(t)} strokeWidth={px(3.8)}>
        {texto}
      </text>
    );
  };
  const marcas: React.ReactNode[] = [];
  const textos: React.ReactNode[] = [];
  if (W && prov) {
    const ids = p.lugares.map((l, i) => [l, i] as const).filter(([l]) => l[0] === dep && l[1] === prov)
      .sort(([a], [b]) => Number(b[2] === dist) - Number(a[2] === dist));
    for (const [l] of ids) {
      const [x, y] = proyectar(l[4], l[3]);
      puesto.push({ x, y, w: px(16), h: px(14) });
    }
    for (const [[, , t, lat, lon]] of ids) {
      const [x, y] = proyectar(lon, lat);
      const n = p.nivelDe(dep, prov, t);
      const es = t === dist;
      const nom = p.nombre(t);
      marcas.unshift(
        <g key={t}>
          <circle className={`dist n${n}`} data-dist={t} data-tip={`${nom}|${avisoDe(n)}`} cx={x} cy={y} r={px(es ? 10 : 7)} />
          {es && <circle className="anillo" cx={x} cy={y} r={px(16)} />}
        </g>,
      );
      const lado = px(nom.length * 12.5 * 0.29 + 13);
      const lugares: [number, number][] = es ? [[x, y - px(26)]] : [[x, y - px(17)], [x + lado, y + px(4)], [x - lado, y + px(4)], [x, y + px(23)]];
      for (const [sx, sy] of lugares) {
        const r = rotulo(nom, sx, sy, es ? 15 : 12.5, es);
        if (r) {
          textos.push(r);
          break;
        }
      }
    }
  } else if (W && dep) {
    for (const f of provsDep) {
      const b = limites(f.geometry.coordinates);
      const r = rotulo(p.nombre(f.properties.id), (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 13);
      if (r) textos.push(r);
    }
  } else if (W) {
    for (const f of p.base.features) {
      const b = limites(f.geometry.coordinates);
      if ((b[2] - b[0]) * escala > f.properties.id.length * 6.5) {
        const r = rotulo(p.nombre(f.properties.id), ...proyectar(...f.properties.c), 11.5);
        if (r) textos.push(r);
      }
    }
  }

  function alBajar(e: React.PointerEvent) {
    cancelAnimationFrame(cuadro.current);
    const actual = lienzo.current?.getAttribute("viewBox")?.split(/[ ,]+/).map(Number) ?? vb;
    toque.current = { x: e.clientX, y: e.clientY, dx: v.dx, dy: v.dy, vb: actual, blanco: e.target, movido: false };
  }
  useEffect(() => {
    const soltar = () => {
      const t = toque.current;
      toque.current = null;
      if (!t) return;
      if (t.movido) {
        const svg = lienzo.current;
        const ahora = svg?.getAttribute("viewBox")?.split(/[ ,]+/).map(Number);
        if (ahora) setVista({ clave, zoom: v.zoom, dx: t.dx + (t.vb[0] - ahora[0]), dy: t.dy + (t.vb[1] - ahora[1]) });
        return;
      }
      const d = (t.blanco as SVGElement | null)?.dataset ?? {};
      if (d.dist) p.elegir({ dist: d.dist });
      else if (d.prov) p.elegir({ prov: d.prov, dist: "" });
      else if (d.dep) p.elegir({ dep: d.dep, prov: "", dist: "" });
    };
    window.addEventListener("pointerup", soltar);
    return () => window.removeEventListener("pointerup", soltar);
  });
  function alMover(e: React.PointerEvent) {
    const t = toque.current;
    if (t) {
      const mx = e.clientX - t.x;
      const my = e.clientY - t.y;
      if (t.movido || Math.hypot(mx, my) > 5) {
        t.movido = true;
        lienzo.current?.setAttribute("viewBox", [t.vb[0] - mx / escala, t.vb[1] - my / escala, t.vb[2], t.vb[3]].join(" "));
        setPista(null);
        return;
      }
    }
    const tip = (e.target as SVGElement).dataset?.tip;
    const r = caja.current?.getBoundingClientRect();
    if (!tip || !r) return setPista(null);
    const [a, b] = tip.split("|");
    setPista({ x: Math.min(e.clientX - r.x + 14, r.width - 200), y: Math.min(e.clientY - r.y + 14, r.height - 60), a, b });
  }
  const zoom = (z: number) => {
    animar.current = true;
    setVista(z ? { ...v, zoom: Math.min(8, Math.max(0.4, v.zoom * z)) } : { clave, zoom: 1, dx: 0, dy: 0 });
  };

  const nombreDep = p.nombre;
  const deps = useMemo(
    () => p.base.features.map((f) => ({ id: f.properties.id, d: caminoDe(f.geometry) })),
    [p.base],
  );

  return (
    <div className="lienzo-caja">
      <div ref={caja} className="mapa-zona" onPointerDown={alBajar} onPointerMove={alMover} onPointerLeave={() => setPista(null)}>
        {W > 0 && (
          <svg ref={lienzo} className="lienzo" viewBox={vb.join(" ")} role="group" aria-label={Z.mapa_ayuda}>
            <clipPath id="mz-pais"><path d={peruD} /></clipPath>
            {elegido && <clipPath id="mz-recorte"><path d={elegido} /></clipPath>}
            <path className="tierra" d={peruD} />
            {elegido ? (
              <>
                <g className="zonas fuera"><Zonas capa={p.capa} /></g>
                <g className="zonas" clipPath="url(#mz-recorte)"><Zonas capa={p.capa} /></g>
              </>
            ) : (
              <g className="zonas"><Zonas capa={p.capa} /></g>
            )}
            {nitidez > 0 && (
              <g clipPath="url(#mz-pais)" style={{ opacity: nitidez.toFixed(2) }} className="relieve">
                <image href={`/mapa/relieve-claro.webp?v=${VERSION_MAPA}`} x={RX} y={RY} width={RX2 - RX} height={RY2 - RY} preserveAspectRatio="none" />
              </g>
            )}
            {deps.map(({ id, d }) => (
              <path
                key={id} className="dep" data-dep={id} data-tip={`${nombreDep(id)}|${avisoDe(p.nivelDe(id))}`} d={d}
                style={id === dep ? { pointerEvents: "none" } : undefined}
              />
            ))}
            {dep && !prov && provsDep.map((f) => (
              <path
                key={f.properties.id} className="prov" data-prov={f.properties.id}
                data-tip={`${p.nombre(f.properties.id)}|${avisoDe(p.nivelDe(dep, f.properties.id))}`}
                d={f.geometry.coordinates.map((x) => anillo(x[0])).join("")}
              />
            ))}
            {elegido && (
              <>
                <path className="halo" d={elegido} />
                <path className="sel" d={elegido} />
              </>
            )}
            {marcas}
            {textos}
          </svg>
        )}
        {pista && (
          <div className="pista" style={{ left: pista.x, top: pista.y }}>
            <b>{pista.a}</b>
            {pista.b}
          </div>
        )}
      </div>
      <div className="controles">
        {dep && (
          <>
            <button type="button" aria-label={Z.subir} title={Z.subir} onClick={p.subir}>←</button>
            <button type="button" aria-label={Z.ver_peru} title={Z.ver_peru} onClick={() => p.elegir({ dep: "", prov: "", dist: "" })}>⌂</button>
          </>
        )}
        <button type="button" aria-label={Z.acercar} title={Z.acercar} onClick={() => zoom(1.4)}>+</button>
        <button type="button" aria-label={Z.alejar} title={Z.alejar} onClick={() => zoom(0.714)}>−</button>
        <button type="button" aria-label={Z.centrar} title={Z.centrar} onClick={() => zoom(0)}>⌖</button>
      </div>
    </div>
  );
}
