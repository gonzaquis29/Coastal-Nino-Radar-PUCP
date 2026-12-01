# Componentes: recorrido para enseñar el código

Cada componente dice **dónde está**, **qué hace**, su **función clave**, **qué entra y qué sale** y un **ejemplo corto**.
Los ejemplos marcados ✔ se corrieron el 1-dic-2026 en la laptop del proyecto (el resultado que se muestra es el real);
los marcados ○ necesitan datos o claves que no están en esa laptop.

Cada componente tiene una etiqueta:

- **App en vivo:** corre cuando alguien usa la app.
- **Genera los datos:** corre antes, a mano o con `python -m radar.actualizar`, y deja archivos que la app lee.
- **Validación:** pruebas con criterios fijados antes de medir; escriben los `validacion.csv` que muestra «Pruebas».

Los ejemplos de Python se ejecutan desde la raíz del repo con el entorno activado.

---

## 1. App en vivo

### 1.1 Corpus oficial vigente: `src/radar/oficial/vigencia.py` · App en vivo
- **Qué hace:** dado una fecha y una macro-región, dice qué comunicado del ENFEN rige y qué avisos del Senamhi aplican.
- **Función clave:** `Corpus.estado_vigente(fecha, macroregion)`; también `parrafos_vigentes(fecha, macroregion)`.
- **Entra → sale:** `data/oficial/*.csv` → un diccionario con el comunicado, los avisos y los párrafos que rigen ese día.
- **Ejemplo ✔:**
  ```python
  from radar.oficial.vigencia import Corpus
  e = Corpus().estado_vigente("2026-12-01", "lima")
  print(e["comunicado"]["id"], e["comunicado"]["estado"])   # enfen-2026-21 Alerta de El Niño Costero
  ```

### 1.2 Mapa de avisos: `src/radar/monitoreo/servicio.py` y `zonas.py` · App en vivo
- **Qué hace:** entrega a la API los avisos de una fecha para un departamento, una región o todo el país, con su nivel más alto.
- **Función clave:** `avisos_de_hoy(fecha, macroregion)`, `avisos_del_departamento(fecha, departamento)`, `avisos_del_pais(fecha)`.
- **Entra → sale:** `data/processed/monitoreo/monitoreo.json` → lista de avisos `{numero, titulo, nivel, fin, url}`. No pide nada a internet.
- **Ejemplo ✔:** `from radar.monitoreo import servicio; len(servicio.avisos_del_pais("2026-12-01"))` → `6`.

### 1.3 Lectura de un texto y comparación con lo oficial: `src/radar/nlp/` · App en vivo
- **afirmaciones.py** parte el texto en frases y saca magnitud, estado y plazos (`afirmaciones(titular, resumen, cuerpo, fecha)`).
- **discrepancia.py** compara cada dato con la historia de comunicados (`referencia(corpus)`, `clasificar(afirmacion, fecha, historia)`).
- **semaforo.py** junta eso con la cercanía de tema por embeddings (`medir_discrepancia(texto, fecha, titular="")`). Solo cuando no hay datos; nunca da color por cercanía.
- **motor.py** corre los modelos MiniLM y e5 en ONNX sin torch.
- **Entra → sale:** un texto y una fecha → categorías por dato (coincide, dato anterior, sin respaldo…) o cercanía alta, media o baja.
- **Ejemplo ✔:**
  ```python
  from radar.nlp import afirmaciones as af, discrepancia
  from radar.oficial.vigencia import Corpus
  historia = discrepancia.referencia(Corpus())
  a = af.afirmaciones("El Niño costero será débil hasta marzo", "", "", "2026-12-01")[0]
  [(f["dato"], f["categoria"]) for f in discrepancia.clasificar(a, "2026-12-01", historia)]
  # [('magnitud', 'desactualizada'), ('fecha', 'sin_respaldo'), ('certeza', 'mas_certeza')]
  ```

### 1.4 Agente de Preguntar: `src/radar/agente/` y `src/radar/comun/palabras.py` · App en vivo
- **Qué hace:** elige una de cuatro herramientas (`estado_vigente`, `buscar_oficial`, `recomendar`, `medir_discrepancia`) y responde con una plantilla fija más citas copiadas de los comunicados. No usa un modelo de lenguaje.
- **Función clave:** `agente.responder(consulta, hoy, perfil)`; el enrutador es `Enrutador.elegir(consulta)` (reglas, y un clasificador para el resto). Las palabras que reconoce están en `config/agente_palabras.csv`.
- **Entra → sale:** una pregunta → `{herramienta, texto, citas, parametros}`.
- **Ejemplo ✔:** `python -m radar.agente.agente preguntar "¿Qué dice el ENFEN sobre la pesca?" --hoy 2026-12-01` →
  `[buscar_oficial · clasificador · …]` y tres citas literales con su comunicado y párrafo.
- **Ejemplo de la regla de avisos ✔:** `palabras.alternativas("aviso_nombre")` → `alarmas?|alertas?|avisos?|advertencias?`.

### 1.5 API y lógica de la app: `src/radar/app/` · App en vivo
| Módulo | Función clave | Para qué |
|---|---|---|
| `api.py` | rutas `/api/*` | expone la API y sirve `web/dist` |
| `servicio.py` | `Servicio.verificar`, `Servicio.preguntar`, `actualizacion()` | arma cada respuesta con los datos ya calculados |
| `textos.py` | `INTERFAZ`, `PREGUNTAR` | todo lo que lee el ciudadano, en un solo lugar |
| `resumen.py` | `calcular()`, `escribir()` | cifras de El estudio desde los archivos de resultados |
| `metodologia.py` | `tarjetas()`, `faltan()` | pruebas de cada parte desde los `validacion.csv` |
| `actualizador.py` | `iniciar()` | hilo que corre `radar.actualizar` al abrir y cada N horas |
| `eventos.py` | `Lote` | registro de uso anónimo, sin texto ni identificadores |
| `esquemas.py` | `PedidoVerificar`, `PedidoPreguntar` | lo que la API acepta |

- **Ejemplo ✔** (con la app abierta):
  ```powershell
  curl http://localhost:8000/api/salud
  curl -X POST http://localhost:8000/api/verificar -H "Content-Type: application/json" -d '{"texto":"El Niño costero será débil este verano","macroregion":"lima"}'
  # {"tipo":"datos","nivel":"revisar","titulo":"Usa un dato anterior del ENFEN", ...}
  ```

### 1.6 Interfaz: `web/src/` · App en vivo
| Carpeta | Contenido |
|---|---|
| `App.tsx`, `main.tsx` | rutas (`/`, `/mapa`, `/preguntar`, `/panorama`), menú y cabecera |
| `pantallas/` | `MiZona.tsx`, `Verificar.tsx` (Revisar un mensaje), `Preguntar.tsx`, `Panorama.tsx` (El estudio) |
| `componentes/` | `Resultado.tsx` (el veredicto), `QueHacer.tsx`, `Cita.tsx`, `Estudio.tsx` (Cómo funciona, Cifras, Pruebas), `Frescura.tsx` (hora de los datos), `Lugar.tsx` (selector región, provincia y distrito) |
| `mapa/` | mapa SVG propio: `MapaZona.tsx`, `geometria.ts`, `zona.ts` (cifras por zona), `datos.ts` |
| `graficos/` | gráficos de El estudio (`Linea`, `Magnitudes`, `Reaccion`, `Temas`, `Youtube`) |
| `api/` | `cliente.ts` (llamadas a `/api`) y `tipos.ts` |
| `textos.ts`, `generado/textos.json` | los textos salen de `radar/app/textos.py` (`python -m radar.app.textos`) |
| `estilos/` | CSS; el vigente es `sobrio.css` sobre `tokens.css` |
| `pruebas/` | 32 pruebas con Vitest |

### 1.7 Base común: `src/radar/comun/` y `src/radar/config.py` · App en vivo
- `config.py`: **único lugar** de rutas, fechas, ritmo de peticiones y frecuencias (`MINUTOS_ACTUALIZAR`, `HORAS_ACTUALIZAR_TODO`).
- `comun/http.py`: `Cliente`, el único que pide páginas (respeta `robots.txt`, ritmo por sitio, reintentos).
- `comun/archivos.py`: escritura atómica, CSV y JSON. `comun/candado.py`: un solo proceso pide páginas a la vez.
- `comun/dominio.py` y `comun/palabras.py`: qué cuenta como tema de El Niño, el mar y el clima.
- `comun/regiones.py`: macro-regiones desde `config/regiones.csv`.

---

## 2. Genera los datos

### 2.1 Actualización completa: `src/radar/actualizar.py`
- **Qué hace:** corre en orden tres pasos y deja el registro de cada uno. Un paso caído no detiene ni borra a los demás.
- **Función clave:** `actualizar(solo=None)`; pasos `paso_monitoreo`, `paso_enfen`, `paso_resumen`.
- **Entra → sale:** internet → `data/processed/app/actualizacion.json`.
- **Ejemplo ✔:** `python -m radar.actualizar` →
  ```
  Avisos del Senamhi, INDECI y sismos: ok, avisos, INDECI y sismos al día
  Comunicados del ENFEN: sin_cambios, no hay comunicados nuevos
  Cifras de El estudio: ok, 2 de 8 cifras con datos
  ```

### 2.2 Avisos y mapa: `src/radar/monitoreo/actualizar.py` (+ `fuentes.py`, `zonas.py`)
- **Fuentes:** Senamhi (avisos en HTML y zonas por WFS), INDECI (notas en gob.pe), USGS (sismos).
- **Función clave:** `actualizar(cliente, ahora)`; si una fuente falla conserva su último dato.
- **Sale:** `data/processed/monitoreo/monitoreo.json`. **Comando:** `python -m radar.monitoreo.actualizar` (≈30 s) ✔.

### 2.3 Corpus oficial: `src/radar/oficial/` (`corpus.py`, `enfen.py`, `enfen_pdf.py`, `senamhi.py`)
- **Qué hace:** baja los comunicados del ENFEN (PDF) y los avisos del Senamhi y los separa en párrafos con estado, magnitud, plazo, tipo y vigencia.
- **Función clave:** `corpus.main()`; `enfen.documentos(cliente)` lista los comunicados del sitio y `enfen.construir(...)` arma las filas.
- **Entra → sale:** sitio del ENFEN y Senamhi → `data/oficial/{comunicados,parrafos,avisos,aviso_dias,probabilidades,validacion}.csv`.
- **Comando:** `python -m radar.oficial.corpus --solo enfen` (solo descarga lo nuevo o cambiado). `radar.actualizar` lo corre únicamente si hay un comunicado nuevo ✔.

### 2.4 Notas de los medios y macro-región (manual): `src/radar/noticias/`, `src/radar/region/`, `src/radar/recoleccion/`
- `noticias/historico.py` lee las notas de Andina, RPP, Exitosa y El Tiempo por sus sitemaps o APIs; `nota.py` las lee **en memoria** (el cuerpo nunca se guarda); `rasgos.py` marca si hablan de El Niño y qué comunicados citan; `filtro.py` elige candidatas.
- `region/asignacion.py` asigna macro-región a un texto con la lista de lugares de `config/lugares.csv`.
- `recoleccion/diario.py` juntó las direcciones de notas día a día en `data/urls/` (cerrado el 22-nov).
- **Sale:** `data/processed/noticias/notas.csv` (sin cuerpo), `regiones.csv`.
- **Ejemplo ✔:**
  ```python
  from radar.region import asignacion
  asignacion.asignar_nota("Lluvias intensas en Piura y Tumbes", "")["macroregion_principal"]   # 'costa_norte'
  from radar.noticias import rasgos
  rasgos.menciones("El Niño costero preocupa a los pescadores")                                 # 1
  ```
- **Comando ○:** `python -m radar.noticias.historico --horas 7` (horas de lectura).

### 2.5 Procesamiento de lenguaje (manual): `src/radar/nlp/`
- `tfidf.py`, `embeddings.py`, `topicos.py`, `temporalidad.py`, `discrepancia.py calcular`: representan las notas, les asignan tópicos y calculan su color frente al ENFEN.
- **Sale:** `data/processed/nlp/` (`discrepancia-todas-notas.csv`, tópicos, vectores). **Comando ○:** `python -m radar.nlp.discrepancia calcular`.

### 2.6 YouTube y modelo de interacción (manual): `src/radar/youtube/`, `src/radar/modelos/`
- `youtube/descarga.py` baja videos y comentarios por la API oficial con cupo diario; `privacidad.py` pone seudónimos; `borrar.py` elimina lo de más de 30 días.
- `modelos/engagement.py` entrena el modelo que predice la interacción de un video según su cercanía a lo oficial.
- **Necesita:** `YOUTUBE_API_KEY` y `RADAR_YOUTUBE_SAL`. **Sale:** `data/raw/youtube/`, `data/processed/modelos/`. **Comando ○:** `python -m radar.youtube.descarga dia1`.

### 2.7 Redes y analítica (manual): `src/radar/redes/`, `src/radar/analitica/`, `src/radar/trends/`
- `redes/enlaces.py`: quién enlaza o cita a las fuentes oficiales. `redes/youtube.py`: red de audiencias entre canales.
- `analitica/eventos.py`: ¿cambia la cobertura después de cada comunicado? `analitica/recomendador.py`: qué fuente oficial recomendar.
- `trends/cargar.py`: Google Trends exportado a mano.
- **Sale:** CSV en `data/processed/red/` y `data/processed/analitica/`, que lee `app/servicio.py` (clase `Panorama`) y `app/resumen.py`.

---

## 3. Validación

Cada parte se midió con **criterios fijados antes de ver los resultados** y sin etiquetado manual; el resultado queda en un
`validacion.csv` que lee `app/metodologia.py`. No conviene volver a correrlas antes de presentar (ver la sección 9 de
[GUIA-LOCAL.md](GUIA-LOCAL.md)).

| Módulo | Qué valida |
|---|---|
| `oficial/validar.py` | el corpus contra referencias externas |
| `noticias/viabilidad.py`, `validar_texto.py`, `validar_magnitud.py`, `validar_citas.py`, `externa.py` | volumen y calidad de la lectura de notas |
| `region/notas.py`, `region/referencias.py` | macro-región contra la sección regional de cada medio |
| `nlp/viabilidad.py`, `nlp/semaforo.py validar`, `nlp/discrepancia.py validar`, `nlp/afirmaciones.py validar`, `nlp/temporalidad.py validar` | modelos, extracción y comparación |
| `agente/agente.py validar` | herramienta correcta y citas literales |
| `app/validar.py`, `validar_tema.py`, `validar_anclaje.py`, `validar_arranque.py`, `validar_memoria.py`, `validar_interfaz.py` | API, filtro de tema, arranque, memoria e interfaz |
| `youtube/viabilidad.py`, `modelos/cercania.py` | volumen de YouTube y cercanía de los videos |

Las pruebas automáticas del código están en `tests/` (una carpeta por paquete; usan HTML sintético, nunca notas reales) y
corren con `python -m pytest`.

- **Ejemplo ✔:** `python -m radar.nlp.temporalidad validar` (usa solo `data/oficial/`) deja su tarjeta en «Pruebas»:
  «Lectura de las fechas», 4 de 5 criterios; el que no pasa es T4 (fin del evento en cada comunicado, 20 de 21).
