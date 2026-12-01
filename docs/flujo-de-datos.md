# Cómo se captura y se procesa la data (leído del código, 1-dic-2026)

Documento local, no se sube. Rutas relativas a `Coastal-Nino-Final/`; los módulos viven en `src/radar/`.

**Automático:** solo los datos del mapa (cada 30 min, mientras `python -m radar.app` está abierto). **Todo lo demás se corre a mano.**

**En esta laptop** existen `data/oficial/`, `data/processed/monitoreo/`, `cache/`, `motor-app/` y `app/`. No están `noticias/`, `nlp/`, `red/`, `analitica/`, `youtube/`, `modelos/` ni `trends/` (se generaron en el equipo de recolección).

## Diagrama

```mermaid
flowchart LR
  S[Senamhi / INDECI / USGS] -->|monitoreo.actualizar<br/>AUTOMÁTICO| M[(monitoreo.json<br/>zonas/*.json)]
  E[ENFEN PDF] -->|oficial.corpus<br/>manual| O[(data/oficial/*.csv)]
  SA[Senamhi avisos] -->|oficial.corpus<br/>manual| O
  N[4 medios] -->|recoleccion.diario<br/>noticias.historico| NC[(noticias/notas.csv<br/>enlaces.csv)]
  NC -->|region.notas| RG[(regiones.csv)]
  NC -->|nlp.*  relee el cuerpo en memoria| NL[(nlp/*.csv)]
  NC -->|redes.enlaces / analitica.eventos| AN[(red/ analitica/)]
  Y[YouTube API] -->|youtube.descarga| YR[(raw/youtube/*.jsonl)]
  YR -->|modelos.engagement / analitica.web| YP[(processed/youtube/<br/>modelos/)]
  M --> MZ[Mi zona]
  O --> MZ
  O --> RV[Revisar y Preguntar]
  M --> RV
  NL --> ES[El estudio]
  AN --> ES
  YP --> ES
```

## A. Mapa: Senamhi, INDECI y USGS (automático)

Quién lo lanza: `app/actualizador.py` (`iniciar` → `_ciclo` → `vencido`) ejecuta `python -m radar.monitoreo.actualizar` (`monitoreo/actualizar.py`, función `actualizar`). Todas las peticiones pasan por `comun/http.py` (`Cliente`: robots.txt, 1 s por host, reintentos).

1. **Lista de avisos.** `monitoreo/fuentes.py::avisos` pide `www.senamhi.gob.pe/?p=aviso-meteorologico` (HTML). `filas_aviso` lee la variable JavaScript `AVMET_FILAS` (o los enlaces, formato antiguo).
2. **Detalle.** Abre la página del aviso más reciente, que trae todos. `texto_visible` (lxml) y `leer_avisos` (expresiones regulares) sacan número, título, nivel, emisión, inicio, fin, texto (hasta 2.500 caracteres) y enlace. El peligro se asigna por palabras del título (`monitoreo/vocabulario.py::peligro`).
3. **Zonas.** `monitoreo/zonas.py::construir` → `descargar_mapa` pide al servidor de mapas `idesep.senamhi.gob.pe/geoserver/ows` (WFS, GeoJSON), un mapa por aviso y día. Copia cruda: `data/raw/zonas/`. `excluyentes` deja cada punto en su nivel más alto y `niveles_por_distrito` calcula el nivel de cada distrito por su punto (shapely).
4. **Sismos.** `fuentes.py::sismos`: API del USGS (GeoJSON), magnitud 3,5 o más, 30 días. Hoy ninguna pantalla los muestra.
5. **Consejos INDECI.** `fuentes.py::notas_indeci` y `leer_nota`: HTML de `gob.pe`, 20 notas; título, fecha, enlace, peligro, departamentos y recomendaciones literales (`vocabulario.py`).
6. **Se guarda en** `data/processed/monitoreo/monitoreo.json` y `data/processed/monitoreo/zonas/<todo|peligro|aviso-N>_<fecha>.json`. Si una fuente falla, se conserva su último dato y queda anotado el error.
7. **En el navegador**, `web/src/mapa/zona.ts` (`cifras`, `porRegion`) saca temperaturas, lluvia y viento del texto de cada aviso.

## B. ENFEN (manual: `python -m radar.oficial.corpus`)

1. `oficial/enfen.py::documentos` encuentra los comunicados en `enfen.imarpe.gob.pe`; `descargar` guarda PDF y página en `data/raw/oficial/enfen/`.
2. `oficial/enfen_pdf.py::extraer` lee el PDF (PyMuPDF): líneas, tablas y párrafos; `pypdf` sirve de control.
3. `enfen.py`: `campos` (fecha, estado, próximo comunicado), `magnitud`, `plazo`, `probabilidades`, `tipo_parrafo` y `region_enso`; `construir` arma las filas.
4. `oficial/validar.py` comprueba los controles.
5. **Se guarda en** `data/oficial/comunicados.csv`, `parrafos.csv`, `probabilidades.csv` y `validacion.csv` (se versionan).
6. `oficial/vigencia.py::Corpus` responde qué rige en cada fecha y macro-región.

## C. Senamhi para el corpus histórico (manual, mismo comando)

1. `oficial/corpus.py::_tabla_senamhi` guarda la tabla en `data/raw/oficial/senamhi/tabla.html.gz`; `senamhi_paginas.py::leer_tabla` la lee.
2. `oficial/senamhi.py::descargar` baja detalle y mapas diarios de los avisos de lluvia, temperatura, etc.
3. `senamhi.py::construir` asigna macro-región por el polígono y escribe `data/oficial/avisos.csv`, `aviso_dias.csv` y sus párrafos. Llega hasta el aviso 477; los nuevos solo están en el mapa (A).

## D. Medios: Andina, RPP, Exitosa y El Tiempo (manual; corte 20-nov)

1. **Direcciones.** `python -m radar.recoleccion.diario` (`andina`, `rpp`, `exitosa`: sitemaps XML; `eltiempo`: API de WordPress) → `data/urls/<fecha>_<persona>.csv` (sin títulos ni cuerpo).
2. **Lectura.** `python -m radar.noticias.historico` → `correr_medio` → `Medio.descubrir` (`noticias/medios.py`) → `Medio.procesar` → `Medio.leer`.
3. **Extracción.** `noticias/nota.py::leer_html` (HTML y JSON-LD) o `leer_api`. Quita bloques ajenos. **El cuerpo solo vive en memoria.**
4. **Rasgos.** `noticias/rasgos.py`: menciones de El Niño, actores citados, comunicados citados, magnitudes y enlaces oficiales.
5. **Se guarda** por medio en `data/raw/noticias/<medio>/notas.csv` y `enlaces.csv`; `historico.py::consolidar` los une en `data/processed/noticias/notas.csv` y `enlaces.csv`.
6. **Región.** `python -m radar.region.notas` (`region/asignacion.py`, `config/lugares.csv`) → `data/processed/noticias/regiones.csv`.

## E. Proceso de texto sobre las notas (manual; cada paso relee el cuerpo)

| Paso | Comando y módulo | Qué hace | Guarda en `data/processed/nlp/` | ¿Lo usa la app? |
|---|---|---|---|---|
| 1. Limpieza | `nlp/preproceso.py` (`bolsa`) | spaCy: lemas, sin palabras vacías ni nombres de medios; solo conteos | (usado por 2 y 4) | No |
| 2. TF-IDF | `nlp.tfidf leer` y `vectores` | Línea base de representación | `conteos.csv`, `tfidf.npz`, `vocabulario.csv` | No (no pasó T4) |
| 3. Embeddings | `nlp.embeddings leer` y `criterios` | MiniLM y e5 contra párrafos del ENFEN | `embeddings.csv`, `vectores.csv` | La comparación de modelos |
| 4. Tópicos y sentimiento | `nlp.topicos leer` y `ajustar` | BERTopic y LDA; polaridad con pysentimiento y zero-shot | `topicos-lectura.csv`, `topicos-notas.csv`, `topicos-nombres.csv` | Tópicos en El estudio |
| 5. Afirmaciones | `nlp/afirmaciones.py`, `temporalidad.py` | Frases con magnitud, estado o fechas | `afirmaciones.csv`, `temporalidad-oficial.csv` | Sí, en vivo en Revisar |
| 6. Comparación | `nlp.discrepancia calcular` | Cada dato contra la historia de comunicados | `discrepancia-todas.csv`, `discrepancia-todas-notas.csv` | El estudio |
| 7. Semáforo | `nlp.semaforo calibrar` | Umbrales de cercanía | `config/semaforo_umbrales.csv` | Sí, Revisar |
| 8. Búsqueda | `nlp/recuperador.py` | Evalúa el buscador de párrafos | `recuperador-*.csv` | El método elegido |

## F. Redes, analítica y modelos (manual)

1. `redes.enlaces` (networkx) → `data/processed/red/citas.csv`, `aristas.csv`, `nodos.csv`.
2. `analitica.eventos validar` → `data/processed/analitica/eventos-por-comunicado.csv`.
3. `analitica/recomendador.py::oficial`: reglas más similitud; la app lo calcula en vivo.
4. `redes.youtube` → `data/processed/red/youtube-*.csv`.

## G. YouTube y Trends (manual)

1. `python -m radar.youtube.descarga dia1|dia2|corte` (`youtube/api.py::Api`, API oficial, JSON) → `data/raw/youtube/<fecha>_busquedas|videos|canales|comentarios.jsonl`. `youtube/privacidad.py` pone seudónimos; `youtube/filtro.py::pasa` decide qué videos entran.
2. `youtube.emociones` (pysentimiento) → `data/processed/youtube/<fecha>_emociones.csv` (solo descriptivo).
3. `modelos.engagement variables|entrenar|evaluar` → variables en `data/processed/youtube/`, resultados en `data/processed/modelos/` (gradient boosting y regresión).
4. `analitica.web todo` → `data/processed/youtube/<fecha>_analitica-puntos.csv` y `data/processed/analitica/web-*.csv`.
5. **Trends:** CSV exportados a mano a `data/raw/trends/`; `trends/cargar.py` los valida.
6. Los datos crudos se borran a los 30 días: `python -m radar.youtube.borrar` (primer vencimiento, 16-dic).

## H. Qué lee cada pantalla

| Pantalla | Pide a la API | La API lee |
|---|---|---|
| Cabecera | `/api/actualizacion` | `monitoreo.json`, `data/oficial/comunicados.csv` |
| Mi zona | `/api/mapa`, `/api/mapa/zonas/…`, `/api/estado` | `monitoreo.json`, `zonas/*.json`, `data/oficial/`; además `web/public/mapa/*.json` y el relieve |
| Revisar | `/api/verificar`, `/api/estado`, `/api/mapa` | `data/oficial/`, `config/semaforo_umbrales.csv`, modelos ONNX (`motor-app/`), vectores (`cache/`), `noticias/notas.csv` para la nota reciente |
| Preguntar | `/api/preguntar` | `data/oficial/`, `monitoreo.json`, `config/agente_preguntas_dev.csv` (entrena el clasificador al arrancar) |
| El estudio | `/api/panorama/…` | `noticias/notas.csv`, `regiones.csv`, `nlp/discrepancia-todas*.csv`, `nlp/topicos-*.csv`, `analitica/eventos-por-comunicado.csv`, `analitica/web-engagement.csv`, `red/citas.csv`, `youtube/*_analitica-puntos.csv` |
| Cómo lo hicimos | `/api/metodologia` | los `validacion.csv` de cada carpeta y `app/eventos.csv` |

La API (`app/api.py`, lógica en `app/servicio.py`) no pide nada a internet.

## I. Un mensaje en «Revisar», paso a paso

1. `web` manda texto, zona y fecha a `/api/verificar` → `app/servicio.py::Servicio.verificar`.
2. `nlp/semaforo.py::Semaforo` extrae afirmaciones (`nlp/afirmaciones.py`) y las compara con la historia de comunicados (`nlp/discrepancia.py`).
3. Si no hay datos, mide la distancia MiniLM (ONNX, `nlp/motor.py`) a los párrafos vigentes.
4. `analitica/recomendador.py::oficial` elige los párrafos de «Qué hacer».
5. Devuelve resultado, cita literal y comunicado. No se guarda el texto.

## J. Una pregunta en «Preguntar»

1. `agente/agente.py::responder` elige herramienta: reglas y regresión logística sobre TF-IDF más e5.
2. `agente/herramientas.py`: `estado_vigente`, `buscar_oficial`, `medir_discrepancia` o `recomendar`.
3. `app/servicio.py::texto_de_respuesta` arma la respuesta con plantillas; no usa un modelo de lenguaje.

## K. Scripts y comandos

No hay carpeta `scripts/` ni `Makefile`. Todo se ejecuta como `python -m radar.<módulo>` (con `.venv\Scripts\python.exe`) o con `npm run` dentro de `web/`. `notebooks/` está vacía.

Los tiempos salen de los comentarios del código y de `docs/`; «sin dato» es que no están anotados. «Falta aquí» indica por qué no corre en esta laptop: **datos** (no están las carpetas de medios o YouTube), **librerías** (no están instaladas spaCy y su modelo, sentence-transformers, pysentimiento, BERTopic ni gensim) o **claves** (`YOUTUBE_API_KEY` y `RADAR_YOUTUBE_SAL`, ausentes).

### Uso diario (corren en esta laptop)

| Comando | Qué hace | Produce | Tiempo | Notas |
|---|---|---|---|---|
| `python -m radar.app` | Abre la app en el puerto 8000 y actualiza el mapa cada 30 min | `data/processed/app/eventos.csv` (uso) | unos 6 s en arrancar | `--sin-actualizar`, `--puerto` |
| `python -m radar.monitoreo.actualizar` | Baja avisos, zonas, notas INDECI y sismos | `processed/monitoreo/` | unos 2 min | Internet |
| `python -m radar.oficial.corpus` | Corpus del ENFEN y Senamhi | `data/oficial/*.csv` (versionados) | 2 min (solo ENFEN) | Internet; `--prueba` no escribe; reiniciar la app |
| `python -m radar.app.textos` | Textos de la interfaz | `web/src/generado/textos.json` | segundos | |
| `npm run build` | Compila la interfaz | `web/dist/` | segundos | |
| `npm run dev` | Interfaz en modo desarrollo | nada | segundos | Pide la API abierta |
| `npm run textos` | Igual que `radar.app.textos` | | | |
| `npm test` | Pruebas de la interfaz | | unos 15 s | |
| `npm run medir` | Criterios de la interfaz en el navegador | `processed/app/interfaz.json` | sin dato | Falla: **datos**; no cubre Mi zona |
| `python -m pytest` | Pruebas de Python | | 1 min | `-m lento` pide BERTopic (**librerías**) |
| `ruff format src tests` y `ruff check src tests` | Estilo | | segundos | |
| `python -m radar.monitoreo.mapa_base` | Límites, lugares y tildes del mapa | `web/public/mapa/*.json` | segundos | Pide `data/raw/limites` y `ubigeo` (están) |
| `python -m radar.monitoreo.relieve` | Imagen de relieve | `relieve.webp`, `relieve-claro.webp` | sin dato | Internet (sin `--claro`) |
| `python -m radar.agente.agente preguntar "…"` | Prueba el agente por consola | | segundos | |
| `python -m radar.nlp.motor preparar` | Modelos ONNX de la app (una vez) | `processed/motor-app/` | sin dato | Ya preparado |

### Datos y análisis

| Comando (`python -m radar.…`) | Qué hace | Produce | Tiempo | Falta aquí |
|---|---|---|---|---|
| `recoleccion.diario --persona <nombre>` | Direcciones de notas | `data/urls/` | sin dato | Corre. **Ojo:** `--publicar` hace pull, commit y push |
| `noticias.historico --horas 7` | Lee las notas de los 4 medios | `processed/noticias/notas.csv`, `enlaces.csv` | varias noches; recalcular, unas 10 h | datos (empezaría de cero) |
| `region.lugares` | Lista de lugares (INEI) | `config/lugares.csv` | sin dato | Ya congelada; no volver a correr |
| `region.notas` | Región de cada nota | `noticias/regiones.csv` | sin dato | datos |
| `nlp.tfidf leer` / `vectores` | TF-IDF | `processed/nlp/` | 23 min la lectura | datos, librerías |
| `nlp.embeddings leer` / `criterios` | Embeddings | `nlp/embeddings.csv`, `vectores.csv` | 73 + 9 min | datos, librerías |
| `nlp.topicos leer` / `ajustar` | Tópicos y sentimiento | `nlp/topicos-*.csv` | 94 + 12 min | datos, librerías |
| `nlp.temporalidad validar` | Fechas de los comunicados | `nlp/temporalidad-oficial.csv` | sin dato | Usa solo `data/oficial` |
| `nlp.discrepancia calcular` | Compara las notas con lo oficial | `nlp/discrepancia-todas*.csv` | 23 min | datos |
| `nlp.semaforo calibrar` / `validar` | Umbrales | `config/semaforo_umbrales.csv` | 3 + 1 min | datos |
| `redes.enlaces` | Red de citas | `processed/red/` | sin dato | datos |
| `analitica.eventos validar` | Efecto de cada comunicado | `processed/analitica/` | sin dato | datos |
| `analitica.recomendador validar` | Evalúa el recomendador | `analitica/recomendador.csv` | sin dato | datos |
| `youtube.descarga dia1` / `dia2` / `corte` | API de YouTube | `raw/youtube/*.jsonl` | por cupo diario | claves |
| `youtube.canales` | Tipo de canal | `processed/youtube/` | 3,5 min | datos |
| `youtube.emociones` | Emociones de comentarios | `youtube/<fecha>_emociones.csv` | 30 a 40 min | datos, librerías |
| `youtube.borrar` | **Borra** datos de más de 30 días (`--simular` para ver) | | segundos | datos |
| `trends.cargar` | Valida los CSV de Trends | `processed/trends/` | sin dato | datos |
| `modelos.engagement variables` / `entrenar` / `evaluar` | Modelo de engagement | `youtube/`, `processed/modelos/` | 4 min las variables | datos. `evaluar` se usa una vez |
| `redes.youtube` | Red de audiencias | `red/youtube-*.csv` | 1 min | datos, claves (sal) |
| `analitica.web todo` | Indicadores web | `analitica/web-*.csv`, puntos de YouTube | 0,5 min | datos |

### Scripts de validación

Se corrieron una vez para decidir y escriben en los `validacion.csv`. **No conviene correrlos antes de presentar.** Casi todos piden **datos**.

| Módulo | Qué valida |
|---|---|
| `app.validar`, `validar_interfaz`, `validar_arranque`, `validar_memoria`, `validar_tema`, `validar_anclaje` | API, interfaz, arranque, memoria y filtros de tema |
| `app.tema`, `app.tema_clima` | Clasificadores de tema (el primero no pasó) |
| `noticias.viabilidad`, `validar_texto`, `validar_magnitud`, `validar_citas`, `externa` | Calidad de la lectura de notas |
| `nlp.viabilidad`, `candidatos`, `reranker`, `hibrido`, `recuperador`, `nli`, `afirmaciones` | Elección de modelos y extracción |
| `youtube.viabilidad`, `agente.agente validar` | Volumen de YouTube y el agente |

`docs/traspaso/referencia/cargar_avisos.py` fue un remedio del 30-nov para cargar avisos; ya no hace falta.

## L. Qué comando genera cada dato que se ve (1-dic)

La app no trae cifras escritas: lee archivos. Después de generar o copiar los datos, ejecutar `python -m radar.app.resumen`
y recargar la página. El resumen queda en `data/processed/app/resumen.json`, con la fecha en que se generó.

| Lo que se ve | Archivo | Comando |
|---|---|---|
| Avisos, niveles, cifras y consejos | `data/processed/monitoreo/monitoreo.json` | `python -m radar.monitoreo.actualizar` (solo, cada 30 min) |
| Estado, magnitud, citas y ejemplos de Revisar | `data/oficial/comunicados.csv`, `parrafos.csv` | `python -m radar.oficial.corpus` |
| Notas leídas y sobre El Niño | `data/processed/noticias/notas.csv` | `python -m radar.noticias.historico` |
| Notas sin dato y reparto por color | `data/processed/nlp/discrepancia-todas-notas.csv` | `python -m radar.nlp.discrepancia calcular` |
| Comunicados seguidos de más notas | `data/processed/analitica/eventos-por-comunicado.csv` | `python -m radar.analitica.eventos validar --ronda c` |
| Videos de YouTube | `data/processed/youtube/validacion.csv` | `python -m radar.youtube.viabilidad` |
| Modelo de interacción | `data/processed/modelos/engagement-validacion.csv` | `python -m radar.modelos.engagement evaluar` (se usa una vez) |
| Tarjetas de Pruebas | los `validacion.csv` de cada parte | el comando que muestra la propia pantalla en «Sin resultados» |
| Palabras con que entiende Preguntar | `config/agente_palabras.csv` | se edita a mano y se reinicia la app |

Para traer las cifras desde el equipo de recolección: ejecutar allí `python -m radar.app.resumen` (el archivo es
`src/radar/app/resumen.py`; usa solo `radar.config` y `radar.comun`) y copiar el `resumen.json` a esta laptop. No
volver a ejecutar aquí el resumen después de copiarlo, porque lo reemplaza.

En esta laptop solo hay datos para el corpus oficial y el monitoreo. El 1-dic se corrió además
`python -m radar.nlp.temporalidad validar` (pasan 4 de 5 criterios; T4 no pasa).

### Pendiente (1-dic, 14:30)
- Ejecutar `python -m radar.app.resumen` en el equipo que tiene los datos de notas y YouTube, y copiar el `resumen.json`.
- Ejecutar ahí los comandos de «Sin resultados en este equipo» para que aparezcan las tarjetas de Pruebas.
- Pasar las expresiones de `LUGARES` y `FECHAS` del agente (`agente.py`) a `config/agente_palabras.csv`.
- Las listas de departamentos por región natural (`web/src/mapa/zona.ts`) siguen en el código: son configuración, pero conviene moverlas a `config/`.
- Los umbrales del Senamhi de la guía de Mi zona (`MiZona.tsx`) siguen en el código, con su fuente.

## M. Qué se actualiza solo y qué no (1-dic)

`python -m radar.actualizar` corre en orden tres pasos y deja el registro en `data/processed/app/actualizacion.json`
(hora, estado y detalle de cada paso; `ok` es la última vez que terminó bien). Un paso que falla no detiene a los otros
ni borra datos: cada comando conserva lo último que tenía. El registro detallado queda en
`data/registros/actualizar-AAAAMMDD-HHMMSS.log`.

| Paso | Qué hace | Cuándo corre solo |
|---|---|---|
| `monitoreo` | `radar.monitoreo.actualizar`: avisos del Senamhi, INDECI, sismos y zonas | cada 30 minutos con la app abierta (`config.MINUTOS_ACTUALIZAR`) |
| `enfen` | mira el sitio del ENFEN (una petición al sitemap) y solo si hay un comunicado nuevo o cambiado corre `radar.oficial.corpus --solo enfen` | cada 6 horas con la app abierta (`config.HORAS_ACTUALIZAR_TODO` o `python -m radar.app --horas N`) |
| `resumen` | `radar.app.resumen`: recalcula las cifras de El estudio con los archivos que haya | igual que el anterior |

**Con la app abierta.** `python -m radar.app` corre la actualización completa al abrir (si pasaron más de 6 horas desde la
última) y luego cada 6 horas; cada 30 minutos solo los avisos. `--sin-actualizar` lo desactiva. Si entra un comunicado
nuevo, la cabecera dice «Reinicia la app»: el corpus se carga al arrancar y no se cambia en caliente.

**Sin la app abierta (tarea programada de Windows).** Ejemplo que corre cada 6 horas; no está creada. Se crea desde una
ventana de PowerShell:

```powershell
schtasks /Create /TN "RadarNinoCostero-Actualizar" /SC HOURLY /MO 6 /ST 06:00 /TR "cmd /c \"cd /d C:\Users\Gonzalo\Desktop\LInux\Proyectos PUCP\Coastal-Nino-Final && .venv\Scripts\python.exe -m radar.actualizar\""
schtasks /Run /TN "RadarNinoCostero-Actualizar"      # probarla una vez
schtasks /Query /TN "RadarNinoCostero-Actualizar" /V /FO LIST
schtasks /Delete /TN "RadarNinoCostero-Actualizar" /F  # quitarla
```

Después de probarla, mirar `data/processed/app/actualizacion.json`. Si la tarea y la app corren a la vez, el candado
(`data/red.lock`) deja que un solo proceso pida páginas: el otro anota «ocupado» y lo intenta en su próximo turno.

**Lo que NO es automático (paso manual explícito):**
- Notas de Andina, RPP, Exitosa y El Tiempo: `python -m radar.noticias.historico` y, después, `radar.nlp.*`; leen miles de
  notas durante horas.
- YouTube: `python -m radar.youtube.descarga`; necesita `YOUTUBE_API_KEY`, `RADAR_YOUTUBE_SAL` y cupo diario.
- Las pruebas de validación de cada parte y el corpus del Senamhi (`radar.oficial.corpus --solo senamhi`).
Esto se dice también en la pantalla «El estudio» (etiquetas «Automático» y «Manual»).
