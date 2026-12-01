# Radar Niño Costero: proyecto completo (alcance, pipeline y plan)

> Este documento era el README. El README actual es un resumen corto; aquí queda el detalle del alcance, las reglas por
> sitio, los criterios de pasa / no pasa y las decisiones. Los comentarios del código que dicen «README» se refieren a
> este documento. Para correr el proyecto, ver [GUIA-LOCAL.md](GUIA-LOCAL.md).

**¿Qué se dice frente a lo que dice el ENFEN?**

**Autores:** Gonzalo Sebastián Quispe Ordoñez y Joseph Celso Aparicio Bohorquez.

## Qué es
Una herramienta que compara lo que circula sobre el Fenómeno El Niño Costero (noticias y videos de YouTube) con la información oficial vigente en cada fecha: comunicados del ENFEN y avisos del Senamhi, ambos expresados por macro-región (costa norte, costa centro, etc.). No decide qué es verdad: **mide cercanía a lo oficial**, la presenta como indicador y **recomienda la fuente oficial** que corresponde, sin señalar medios ni canales individuales.

**Por qué este tema.** Hay una temporada de lluvias por delante y la información oficial es técnica y está dispersa. El corpus oficial es pequeño y ordenado (~20 comunicados en 2026), lo que lo hace factible. Una muestra inicial indica que los medios tradicionales tienden a reproducir al ENFEN, mientras que en YouTube circulan títulos claramente exagerados: el contraste interesante está entre ambos.

## Estado actual (1-dic-2026, rama `version-final`)
Cambios hechos después del congelamiento del 27-nov. Están en `version-final`; `main` no se tocó.

### Cómo está la app
| Pantalla | Qué hace | Estado |
|----------|----------|--------|
| Mi zona (`/mapa`) | Avisos del Senamhi de hoy y los dos días siguientes por región, provincia o distrito; cifras por región natural con el aviso de origen; estado de El Niño según el ENFEN | Los avisos se actualizan cada 30 min con la app abierta |
| Revisar un mensaje (`/`) | Compara un texto con el comunicado vigente del ENFEN y muestra la frase oficial; los consejos por lugar van plegados debajo del resultado | Funciona, con los límites de abajo |
| Preguntar (`/preguntar`) | Responde con textos literales del ENFEN y el resumen de avisos (de todo el país si no hay zona), y dice qué herramienta usó | Funciona, con los límites de abajo |
| El estudio (`/panorama`; `/metodologia` abre la misma página en las pruebas) | Una sola página: cómo se captura y procesa cada fuente (módulo y archivo), cifras calculadas y pruebas | Las cifras salen de `python -m radar.app.resumen`; lo que no tiene archivos en el equipo dice con qué comando generarlo |

- Diseño nuevo en toda la app: fuente Figtree, fondo blanco y solo modo claro. El mapa es un SVG propio, sin recursos externos.
- Pruebas: 804 de `pytest` (2 omitidas y 1 `lento` sin correr) y 32 de `npm test`; `ruff` y `npm run build` sin errores. Los flujos se recorrieron en el navegador a 1366, 1024 y 375 px, sin fallas graves de accesibilidad (axe).
- Se actualizan solos los avisos (cada 30 min) y el ENFEN (se revisa cada 6 horas); las notas de los medios y YouTube son manuales.
- Los datos del mapa no se versionan. `python -m radar.app` los descarga al abrir (si tienen más de 30 min) y cada 30 min, en un proceso aparte; `--sin-actualizar` lo desactiva. La API sigue sin pedir nada a internet. La cabecera muestra la hora de la última descarga y avisa si falló.

### Qué datos faltan o están desactualizados
- **Comunicado del ENFEN:** cargado hasta el N.° 21 (30-nov). No se actualiza solo: `python -m radar.oficial.corpus` y reiniciar la app. En esa carga, el control «número del PDF = dirección» falla solo por el sufijo «-2» de la dirección del N.° 21; siguen las fallas conocidas del estado en la página (N.° 17 a 20) y de `pypdf` en el N.° 19.
- **El estudio:** faltan en `data/processed/` las carpetas `noticias`, `region`, `red`, `nlp`, `analitica`, `youtube`, `trends`, `modelos` y `agente` (las tiene el equipo de recolección; los datos de YouTube vencen a los 30 días). Sin ellas no hay gráficos ni «nota reciente» en Revisar, y El estudio muestra «Sin datos» con el comando que falta en lugar de las cifras.
- **Mapa:** un distrito «Sin aviso» es uno que ningún aviso descargado cubre (el 1-dic, 217 de 1874). 19 de los 1893 distritos del ubigeo no tienen coordenadas y no aparecen.
- **Cifras:** valen para una zona amplia, nunca para un distrito, y pueden repetirse varios días porque el aviso las repite. «El aviso no da cifra» y «Sin aviso» distinguen los dos casos.
- **Corpus de avisos:** `data/oficial/` llega hasta el aviso 477; los avisos más nuevos solo están en los datos del mapa.

### Qué falta o no funciona bien
- Las cifras de cada aviso se sacan de su texto con reglas: si el Senamhi cambia la redacción, saldrá «Sin cifra».
- **Revisar** no reconoció como dato frases como «El ENFEN declara no activo El Niño costero», «Ya no hay alerta» o «terminará en abril de 2027»: responde «No trae un dato que podamos comparar».
- **Preguntar** reconoce desde el 1-dic las preguntas por alarmas, alertas, avisos o peligros con una regla aparte; los criterios del agente (A1 a A5) no se volvieron a medir.
- **Preguntar** elige entre pocas respuestas fijas: a preguntas muy concretas (la temperatura de un distrito) responde con avisos o párrafos generales. Para una región sin consejos del ENFEN (Cusco) muestra los de Lima y Callao, que pueden hablar de lugares de la costa norte.
- La primera pregunta tras abrir la app puede tardar unos 4 s; las siguientes, menos de 1 s. Antes de presentar conviene hacer una.
- Los criterios P, U e I no se volvieron a medir con las pantallas nuevas: `npm run medir` se detiene en El estudio por los datos faltantes y no cubre Mi zona.
- No hubo pruebas con usuarios.

## Cómo montar el proyecto
Requisitos: Python 3.13 (con él se midió y se prueba) y git; Node 22 para la interfaz.

```bash
git clone https://github.com/gonzaquis29/Coastal-Nino-Radar-PUCP.git
cd Coastal-Nino-Radar-PUCP
python -m venv .venv
.venv\Scripts\activate            # Windows; en Linux o macOS: source .venv/bin/activate
pip install -e ".[dev,app,youtube]" -c restricciones.txt   # una sola vez (Python 3.13); con ",nlp" para los modelos
```

| Para qué | Comando | Cuándo |
|----------|---------|--------|
| Recolección diaria de notas | `python -m radar.recoleccion.diario --persona <nombre> --publicar` | 1 vez al día, máximo 48 h entre ejecuciones |
| Corpus oficial (ENFEN y Senamhi) | `python -m radar.oficial.corpus` | tras un "Nuevo documento del ENFEN" y antes del corte |
| Histórico y notas nuevas de los 4 medios | `python -m radar.noticias.historico --horas 7` | de noche hasta completar el histórico; luego tras la recolección diaria y antes del corte (se reanuda solo) |
| Pruebas de viabilidad de noticias | `python -m radar.noticias.viabilidad filtro\|rpp\|resultados` | `filtro` antes del histórico; `rpp` y `resultados` al terminarlo |
| Texto limpio del cuerpo de las notas (validación) | `python -m radar.noticias.validar_texto` | al cambiar `noticias/nota.py` o si un medio cambia su plantilla |
| Macro-región de las notas y su validación | `python -m radar.region.notas` | tras cada ejecución del histórico (sin peticiones a los medios) |
| Lista de lugares (ubigeos del INEI) | `python -m radar.region.lugares` | ya congelada el 27-oct-2026 (no se vuelve a correr) |
| App: interfaz (construir) y API | `cd web && npm install && npm run build`, luego `python -m radar.app` (http://localhost:8000) | `build` al cambiar `web/`; la API para usar la app |
| App: motor sin torch (una vez) | con internet, `python -c "from huggingface_hub import hf_hub_download as d; [d(r, 'onnx/model.onnx') for r in ('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2', 'intfloat/multilingual-e5-small')]"` y luego `python -m radar.nlp.motor preparar` (pide el extra `nlp`; deja además 940 MB de pesos en disco, con los que la API usa 776 MB de memoria en vez de 2 GB) | sin esto la app usa torch y arranca en unos 18 s en vez de 5,5 ([sección 14](app/definicion.md)) |
| App: filtro de tema | `python -m radar.app.validar_tema muestra\|validar` | ya medido el 23-nov (se mira una vez; repetir va con `--repetir`) |
| App: criterios | `python -m radar.app.validar`; con la API corriendo, `cd web && npm run medir` y `python -m radar.app.validar_interfaz` | si cambian los datos o la app |
| Actualizar todo lo automático | `python -m radar.actualizar` (avisos, comunicados nuevos del ENFEN y cifras; deja `data/processed/app/actualizacion.json`) | la app lo corre sola al abrir y cada 6 horas (`--horas N`); también con una tarea programada ([docs/flujo-de-datos.md](flujo-de-datos.md), sección M) |
| App: cifras de El estudio | `python -m radar.app.resumen` (escribe `data/processed/app/resumen.json`) | tras cambiar los datos; en el equipo que los tiene |
| Pruebas | `python -m pytest` y `cd web && npm test`; `python -m pytest -m lento` para BERTopic | antes de cada commit; GitHub las corre en cada subida |
| Estilo | `ruff format src tests` y `ruff check src tests` | antes de cada commit |

- **Se versiona:** el código (`src/radar/`), la configuración (`src/radar/config.py` y `config/*.csv`), `data/urls/`, `data/oficial/` y `docs/`.
- **Se genera al ejecutar (no se versiona):** `data/raw/` (descargas y listas de notas, nunca su cuerpo), `data/processed/` (notas leídas: titular, resumen y rasgos) y `data/registros/` (registro detallado de cada ejecución, con los errores).
- **Para cambiar** fechas del proyecto, user-agent, ritmo de peticiones, reintentos, rutas o qué notas se descargan: `src/radar/config.py`. Regiones, lugares, estaciones, términos del filtro, secciones excluidas o actores: `config/*.csv`. No hace falta tocar otro código.
- Dependencias de Python en `pyproject.toml` (fuente única). La interfaz de la app (React con Vite) tiene su propio `package.json` en `web/`.

## Preguntas que responde
1. ¿Qué tan alineadas están las noticias y los videos con la información oficial vigente en su fecha y macro-región?
2. ¿Qué fuentes enlazan o citan a ENFEN, Senamhi e Indeci, y cuáles no? (red de enlaces y citas)
3. ¿Qué temas y emociones dominan por macro-región (costa norte, costa centro, Lima) y mes?
4. ¿Reacciona el discurso público a cada comunicado nuevo? (efecto comunicado)
5. ¿El contenido más alejado de lo oficial tiene más engagement? ¿Cómo varía el interés del público por departamento? (analítica web)
6. ¿Las audiencias de los canales más alejados de lo oficial se cruzan con las de los medios? (red social)
7. Dado un contenido dudoso, ¿qué fuente oficial y qué notas alineadas le corresponden a una persona según su macro-región e interés? (recomendación)
8. ¿Puede un agente responder solo con texto oficial?

## Producto
**Usuario principal:** el ciudadano de la costa que recibe un titular o mensaje en el celular y quiere saber si coincide con lo oficial. **Usuario secundario:** el periodista o analista que quiere el panorama. Definición completa, aprobada el 19-nov: [docs/app/definicion.md](app/definicion.md).

- **Hoy (inicio):** el estado de El Niño en tu zona, con la escalera de estados del ENFEN, la regla de magnitud prevista y los avisos vigentes del Senamhi. Las palabras que no todos conocen (ENFEN, Senamhi, El Niño costero, magnitud) abren un glosario. Rediseño del 23-nov ([docs/app/definicion.md](app/definicion.md), sección 11).
- **Verificar (ciudadano, en la misma pantalla):** se pega un texto y se recibe la respuesta en palabras simples. **Con datos comparables** (el 6 % de los titulares reales), hay un veredicto por dato: coincide, usa un dato anterior, el ENFEN no dice eso, o no coincide. **Sin datos** (el 94 %), no hay semáforo: se muestra la *cercanía* con lo que dice hoy el ENFEN (alta, media o baja), aclarando que no mide si es cierto. Muestra además el estado vigente, la frase o el párrafo oficial y, plegado, qué hacer en tu lugar según el interés.
- **Preguntar:** el agente, con citas literales.
- **Cómo se habló (Panorama, analista):** los hallazgos de 2026 y gráficos de lo oficial frente a lo que circuló, el desfase de magnitud, la reacción a cada comunicado, los temas, quién cita a lo oficial y YouTube (interacción y cercanía).
- **Metodología:** dentro de El estudio, cómo funciona cada fuente y cómo se validó cada parte. El uso de la app se sigue registrando sin identificadores, pero ya no se muestra en pantalla.

**Semáforo** (`radar.nlp.semaforo.medir_discrepancia`; detalle en [docs/nlp/discrepancia.md](nlp/discrepancia.md)):
- **Si el texto afirma datos sobre El Niño** (magnitud, estado, fechas), manda la comparación con el comunicado vigente: 🔴 rojo si alguno lo contradice; 🟡 amarillo si alguno está desactualizado, no tiene respaldo, usa otra escala o afirma con más certeza que lo oficial; 🟢 verde si todos están respaldados.
- **Si no afirma datos** (la mayoría de las notas), el color lo da la distancia de minilm a los párrafos del ENFEN vigentes en la fecha, sin los de definiciones: 🟢 verde si es cercano (llega al percentil 95 del control negativo), ⚪ gris si es lejano (no pasa del percentil 75 del negativo) y 🟡 amarillo entre ambos. **Lejos no es contradecir:** por distancia nunca sale rojo.
- Los umbrales se calibran **por separado para textos cortos (hasta 100 palabras) y cuerpos de nota**. Si un tipo no separa los controles (AUC < 0,8) o sus umbrales se cruzan (percentil 25 del positivo ≤ percentil 75 del negativo), muestra solo la distancia, sin colores.
- El NLI no entra en la app: su único intento (frases sin datos) se cerró el 8-nov porque no hay pares naturales suficientes para evaluarlo ([docs/nlp/discrepancia.md](nlp/discrepancia.md)).

**Categorías de interés**, tomadas solo de temas presentes en los textos oficiales (los comunicados no tratan agricultura ni salud): Pesca y mar · Lluvias, ríos y huaicos · Calor · Prevención y emergencias. Los tópicos de las noticias se usan para confirmar que también aparecen en lo que circula.

**Validación con usuarios:** solo offline más el uso registrado durante la presentación; se declara como limitación.

## Cobertura del sílabo
| Tema del sílabo | Semana | Componente del proyecto |
|-----------------|--------|-------------------------|
| Internet y protocolos de intercambio | 1 | Sección de protocolos web del informe (HTTP, `robots.txt`, sitemaps, API REST) |
| Lenguajes de etiquetas; web scraping y crawling | 2-3 | Recolección de medios (HTML, sitemaps XML, RSS, JSON-LD) y del ENFEN y Senamhi |
| Redes sociales | 3 | Red social de audiencias de YouTube (respaldo: co-mención de actores) |
| Procesamiento de lenguaje natural y preprocesamiento | 4 | Limpieza, lematización y asignación de región |
| Representación vectorial | 6 | TF-IDF y embeddings |
| Búsqueda y recuperación | — | Recuperador del agente (índice en memoria, recall@k) |
| Sentimiento y minería de opinión | 7 | Polaridad de las notas (descriptiva); polaridad y emociones de videos y comentarios |
| Modelamiento de tópicos | 8 | LDA y BERTopic |
| Web analytics: conceptos, etapas, métricas | 10-11 | KPIs de engagement, interés en Trends, indicadores de los medios, registro de uso de la app |
| Herramientas y dashboards | 12 | Dashboard propio: API en FastAPI e interfaz en React |
| CRISP-ML(Q) | 13 | Estructura del informe |
| Datos minados como insumo de ML | 14 | Modelo de engagement (o su alternativa con Trends) |
| Sistemas de recomendación | — | Recomendador híbrido |
| Arquitecturas basadas en agentes | 15 | Agente con herramientas |
| Dinámica de los procesos web | — | Estudio de eventos |
| Estructura web | — | Red de enlaces y citas |

## Pipeline
| # | Etapa | Detalle |
|---|-------|---------|
| 1 | Recolección | **Oficial:** comunicados ENFEN 2026 (texto del PDF; la página HTML como control) y avisos meteorológicos del Senamhi (tipo, nivel, macro-región por el polígono oficial del aviso, vigencia), partidos en párrafos; ver "Corpus oficial". **Noticias:** 4 medios (ver "Alcance de datos"), descubriendo las notas según "Cobertura histórica" y leyendo el HTML de cada nota (El Tiempo, por su API). El cuerpo se procesa en memoria y no se guarda: solo se conservan titular, resumen, `datePublished`, sección, hipervínculos, citas a fuentes oficiales, comunicados citados, magnitudes, resultados de la capa 5 y vectores; la etapa de NLP vuelve a leer los cuerpos. Definición: [docs/noticias/definicion.md](noticias/definicion.md); el cuerpo se entrega en líneas y sin recomendados, promociones ni créditos ([docs/noticias/texto.md](noticias/texto.md)). Se recolecta además una muestra de notas de otros temas de los mismos medios, solo para el control negativo. **YouTube (API oficial):** título, descripción (incluidos sus enlaces), canal, fecha, métricas (vistas, likes, n.° de comentarios) y comentarios seudonimizados. **Google Trends:** interés semanal por departamento, exportado manualmente en CSV en una sola consulta por departamento para que las semanas sean comparables. Respeta `robots.txt` y limita la tasa de peticiones. |
| 2 | Preprocesamiento | Limpieza, tokenización, stopwords, lematización en español (spaCy). Asignación de macro-región (ver "Alcance de datos"). |
| 3 | Representación | TF-IDF (línea base) contra embeddings multilingües livianos (MiniLM / e5-small) con similitud coseno. |
| 4 | Tópicos | LDA contra BERTopic, ajustados sobre todo el corpus y luego agregados por mes y macro-región (ajustar por cada grupo dejaría grupos casi vacíos); sentimiento por tópico. Los tópicos se nombran con sus palabras clave (c-TF-IDF), sin LLM. |
| 5 | Sentimiento y emociones | Polaridad y emociones con modelos preentrenados en español (pysentimiento); acuerdo con un clasificador zero-shot independiente medido con kappa. **Resultado (7-nov):** en las notas, pysentimiento casi no asigna emociones y la polaridad no pasa el kappa (0,12), así que queda solo como descriptiva ([docs/nlp/topicos.md](nlp/topicos.md)). Las emociones se prueban en los comentarios de YouTube. |
| 6 | Red de enlaces y citas | Grafo de fuentes (notas y videos) → fuentes oficiales con `networkx` (centralidad, PageRank). Combina hipervínculos de las notas, **menciones en texto** ("según el ENFEN", porque no todos los medios enlazan) y enlaces a sitios oficiales en las descripciones de los videos (agranda la red y conecta ambas verticales). Es análisis de estructura web. |
| 7 | Red social (YouTube) | Red canal–canal por comentaristas compartidos (proyección de la red bipartita usuario–video, usuarios seudonimizados): centralidad y comunidades, reportadas por tipo de canal (oficial, medio, otros; ver "Tipo de canal"). **Respaldo** si no hay volumen de comentarios: red de co-mención de actores en noticias (lista de actores en "Alcance de datos"). **Resultado (22-nov;** [docs/redes/youtube.md](redes/youtube.md)**):** 117 canales y peso de Salton, sin los comentarios de los dueños; la modularidad supera a 500 nulos bipartitos (0,241 frente a un p95 de 0,230), pero las comunidades no son estables entre métodos y en parte se agrupan por país. La pregunta 6 no es concluyente. |
| 8 | Índice de discrepancia | **Flujo por capas** ([docs/nlp/discrepancia.md](nlp/discrepancia.md)): la capa 3 extrae las afirmaciones sobre El Niño con datos (magnitud, estado, fechas) y la capa 5 compara cada dato con la historia de comunicados del ENFEN en cuatro dimensiones (dato, escala, tiempo y certeza): respaldado, desactualizado, sin respaldo, contradice, de otra escala o de otra fuente. Si no hay datos evaluables, decide la distancia semántica (minilm) a los párrafos vigentes. El NLI se cerró el 8-nov: con notas reales y umbral 0,5 daba demasiadas falsas alarmas, y su único intento, con las frases sin datos, no tuvo pares naturales suficientes para evaluarse. Se aplica a notas y a título/descripción de videos. ~~Plan original: tres señales frente al **párrafo** oficial más cercano del comunicado o aviso vigente: (a) distancia semántica, que mide si hablan de lo mismo; (b) **NLI** multilingüe (`mDeBERTa-v3-base-xnli-multilingual-nli-2mil7`), que mide si el texto contradice al párrafo: cada frase del texto se compara con el párrafo oficial más parecido y el texto se marca como contradictorio si alguna frase supera un umbral de probabilidad de contradicción calibrado con las contradicciones sintéticas; (c) regla de magnitud distinta de la oficial (p. ej. "extraordinaria" cuando el ENFEN dice "fuerte"). La similitud sola no basta: un texto exagerado sobre El Niño es temáticamente muy parecido al comunicado. Se aplica a notas y a título/descripción de videos. **En revisión (28-oct):** los pilotos con notas reales descartaron el NLI con umbral 0,5 y la comparación con el párrafo más parecido; el índice se apoya en reglas por dato y distancia, con el NLI acotado a un intento, sobre un flujo por capas.~~ |
| 9 | Efecto comunicado | **Cerrado el 8-nov como descriptivo** ([docs/analitica/eventos.md](analitica/eventos.md)): cada comunicado se compara con la semana anterior en los mismos días; la proporción sobre El Niño sube en 14 de 20 (mediana +51 %; 14 de 18 y +63 % antes del corte), pero ningún método pasó la prueba de potencia (con 18 eventos, tampoco la de tamaño), así que no hay valor p. Plan original: estudio de eventos: cada comunicado del ENFEN es un evento; ventana corta de −3 a +7 días comparada contra días sin evento en volumen de notas y videos, emociones y engagement; Trends se compara por semana (semana del comunicado frente a las anteriores), porque sus datos son semanales. Ventanas cortas porque hay un comunicado cada ~2-4 semanas. Los avisos del Senamhi **no** son eventos (más de 400 en 2026): sirven como contexto regional. |
| 10 | Analítica web | KPIs de engagement en YouTube (vistas, likes, comentarios, tasa de engagement) frente al índice de discrepancia; interés de búsqueda por departamento (Trends) alrededor de cada comunicado (las series de cada departamento se comparan por su forma en el tiempo, no por su nivel, porque cada una se normaliza por separado; para comparar niveles entre departamentos se usa una consulta nacional con desglose por región); registro propio de eventos del dashboard (web usage mining); indicadores secundarios de los medios (volumen, sección, tiempo de reacción tras un comunicado). **Resultado (22-nov;** [docs/analitica/web.md](analitica/web.md)**):** dentro de un mismo canal, los videos más alejados de lo oficial tienen algo más de engagement (ρ −0,17, IC por canal −0,26 a −0,10), y los que contradicen al ENFEN no tienen más. El interés de Trends no sigue de forma medible a la cobertura semanal; los medios citan cada comunicado en 1 a 2,5 días (mediana). |
| 11 | Modelo de engagement | Modelo propio entrenado con los datos minados: predice la tasa de engagement de un video ((likes + comentarios) / vistas) a partir del índice de discrepancia, emociones, tópicos y rasgos del título (mayúsculas, exclamaciones, emojis), con los suscriptores del canal y los días desde la publicación como controles (las métricas se descargan en una sola fecha, así que los videos antiguos acumularon más tiempo). Se excluyen los videos con menos de 14 días al momento de la descarga, porque su tasa todavía es inestable. Regresión lineal y gradient boosting contra una línea base; importancia de variables. Muestra con varios términos de búsqueda, orden por fecha y tramos de tiempo para reducir el sesgo del ranking de YouTube; likes ocultos como dato faltante. **Resultado (22-nov;** [docs/modelos/engagement.md](modelos/engagement.md)**):** logit de la tasa suavizada y gradient boosting, sin emociones (son solo descriptivas) y con el último video del 8-nov; ordena con Spearman 0,43 dentro de cada tipo de canal, mejora el MAE un 12,6 % frente a la persistencia y el contenido agrega poco (+0,063), con la cercanía a lo oficial como único aporte estable. Desde septiembre la tasa de los medios cae a la mitad (cambio de régimen declarado). |
| 12 | Recomendador híbrido | **Basado en conocimiento:** reglas con macro-región, aviso vigente del Senamhi y estado del ENFEN filtran qué información corresponde. **Basado en contenido:** similitud de embeddings ordena comunicados, avisos y notas alineadas. Entrada: un contenido (nota o video) y un perfil (macro-región, categoría de interés). |
| 13 | Agente con herramientas | Decide qué herramienta usar según la consulta: `buscar_oficial` (párrafos de comunicados y avisos con un índice en memoria, filtrando por fecha vigente), `estado_vigente(fecha, región)`, `medir_discrepancia(texto)` y `recomendar(perfil)`. Sin LLM (decisión del 9-nov): reglas y un clasificador de intención (TF-IDF y e5) eligen la herramienta, y los parámetros se extraen con reglas. La respuesta se arma con plantillas y citas textuales, y un control verifica que cada cita exista literalmente en la fuente. Validado el 9-nov ([docs/agente/definicion.md](agente/definicion.md)). |
| 14 | Dashboard | API en FastAPI (`radar.app`) que expone el semáforo, el estado vigente, el recomendador, el agente y los resultados precalculados, más una interfaz en React con Vite (`web/`) con las pantallas Hoy (con Verificar), Preguntar y Cómo se habló (Metodología al pie) y el registro de uso desde el navegador (ver "Producto" y "Despliegue"). Decisión del 19-nov, que reemplaza a Streamlit. |

**Opcional (primero en recortarse):** transcripciones de YouTube (la API oficial no las entrega para videos ajenos).

**Descartado:** clasificador del estado oficial a partir del texto. Su etiqueta sale de la fecha, así que aprendería la época y no el contenido, y con partición temporal faltarían clases en la prueba.

## Alcance de datos
**Ventana de datos.**

```
1-ene-2026 ─────────── 24-oct ─────────── 20-nov ──── 27-nov ── 1-dic
   │◄──── hacia atrás: histórico ────►│◄─ hacia adelante ─►│◄ monitoreo ►│ presentación
```

- **Hacia atrás (1-ene → 24-oct):** se recupera de una vez en la semana 1. Empieza el 1 de enero porque es el ciclo completo de este El Niño: el comunicado N.° 01 (15-ene) pasó de "No activo" a "Vigilancia" y luego vino "Alerta", y el índice compara cada texto con el estado vigente en su fecha. Del 1 al 14 de enero sirve como línea base antes del primer comunicado; ir más atrás no aporta.
- **Hacia adelante (24-oct → 20-nov):** recolección diaria (ver "Recolección diaria"). **Corte: viernes 20-nov-2026 a las 23:59**, con una descarga final que también refresca los datos de YouTube.
- **Monitoreo (21 → 27-nov):** el recolector sigue corriendo solo, sin desarrollo nuevo, para la fase 6 de CRISP-ML(Q).

Consecuencias de las fechas:
- El modelo de engagement entrena con enero–agosto y prueba con septiembre–corte. Como excluye videos con menos de 14 días, el último video que entra es del 6-nov.
- En el estudio de eventos solo tienen ventana completa (+7 días) los comunicados publicados hasta el 13-nov.
- Los datos crudos de YouTube de la descarga del corte vencen a los 30 días: se borran a más tardar el **20-dic-2026**.

**Cobertura histórica, validada el 24-oct-2026.** Los sitemaps de Andina y RPP solo listan los últimos días, así que el histórico se recupera por otras vías:

| Fuente | Histórico (1-ene → 24-oct) | Hacia adelante | Validación |
|--------|----------------------------|----------------|------------|
| ENFEN | Sitemap de entradas y de archivos PDF | Revisión diaria | El sitemap lista los comunicados desde el N.° 01 (15-ene) |
| Senamhi | Lista de avisos del año y página de avisos anteriores | Revisión diaria | Páginas revisadas |
| Andina | Número de nota desde el 1.057.700: `noticia.aspx?id=N` redirige (301) a la dirección con el slug, **también en notas no publicadas**, que se descartan al leer la nota (segunda petición). ~40 mil números; las notas en inglés comparten numeración y se reconocen por el slug | Sitemaps diarios | 25 de 25 notas en inglés reconocidas |
| RPP | Archivo `/archivo/<AAAA-MM-DD>` de todas las secciones, **con su paginación** (`page-1`, `page-2`… en JSON): ~12 peticiones por día, con titular y hora | Sitemaps diarios | **99,6 %** de 1.128 notas de 7 copias de 2026 de su sitemap de noticias en Wayback; las páginas "live" no están |
| Exitosa | Sitemaps mensuales (~2.000 notas por mes); los 141 números que faltan (incluido el hueco del 31-may) se prueban con `/actualidad/x-nN` | Sitemap de noticias | 20.824 notas de enero a octubre |
| El Tiempo | API REST de WordPress (sus sitemaps están congelados desde el 9-oct); el cuerpo viene en la API | API REST | 4.568 notas en 2026 |
| YouTube | API con `publishedAfter` / `publishedBefore` | Descarga del corte | Documentación oficial |
| Google Trends | Una exportación por departamento que cubre todo el período | Se vuelve a exportar en el corte | — |

**Cómo se acota el volumen hacia atrás:**
1. Se filtra primero **por título**, sin descargar el cuerpo (el slug de la dirección y, en RPP y El Tiempo, el título de la vía), con términos de `config/terminos_titulo.csv`: El Niño, ENFEN, Senamhi, Indeci, lluvias, huaicos, calor, anchoveta, etc.
2. **El título solo no alcanza:** en la recolección diaria pierde 22,8 % de las notas que nombran El Niño en su resumen o primer párrafo (umbral 20 %; ver "Pruebas de viabilidad"). Por eso se descargan además todas las notas de secciones de noticias de RPP y Exitosa (sin deportes ni espectáculos) y todas las de Andina y El Tiempo: la pérdida estimada baja a 2,7 %.
3. El cuerpo se procesa en memoria y se descarta. A 1 petición por segundo por medio, en paralelo: ~21 h, dominadas por Andina (~77 mil peticiones), repartidas en noches.

Detalle de las mediciones en `docs/recoleccion/validacion-2026-10-24.md` (retirado en la limpieza del 1-dic; sigue en la etiqueta `respaldo-antes-limpieza`) y `docs/noticias/validacion-2026-10-24.md` (retirado en la limpieza del 1-dic; sigue en la etiqueta `respaldo-antes-limpieza`).

**Recolección diaria.** `python -m radar.recoleccion.diario --persona <nombre> --publicar`, a mano, **una vez al día** y con **máximo 48 h entre ejecuciones** (la sección Perú de RPP llega a cubrir solo 3,4 días y el `sitemap-ultimo` de Andina, 2-3). Guarda solo dirección, número de nota, medio, fecha, sección y fecha de recolección, sin título ni texto, en un archivo por ejecución (`data/urls/AAAA-MM-DD_<persona>.csv`); no duplica notas y avisa si quedó un hueco. Definición y uso: [docs/recoleccion/diaria.md](recoleccion/diaria.md).

**Medios.**
- **Andina** (agencia estatal): control positivo; se reporta aparte de los medios privados.
- **RPP, Exitosa:** medios privados nacionales.
- **El Tiempo (Piura):** medio regional de la costa norte, la zona más afectada; los otros tres son de Lima.
- **La República: excluida.** Su sitemap cubre 2-3 días, su `robots.txt` prohíbe el archivo, la paginación y las etiquetas, y Common Crawl casi no tiene sus notas de 2026. Solo tendría ~1 mes de datos frente a ~11 de los demás: compararla sería engañoso y sumaría trabajo sin aportar al histórico.
- **Infobae Perú: excluido.** Sus términos prohíben expresamente "copiar … usar, tratar" sus contenidos (cláusula 3.4).

Todos los términos de uso prohíben reproducir el contenido sin autorización (Exitosa limita el uso a fines personales), y la ley peruana no tiene una excepción para minería de textos. Por eso el cuerpo de las notas solo se procesa en memoria, se guarda únicamente lo que el D. Leg. 822 no protege o permite citar (art. 9: noticias del día con fuente, simples hechos o datos; art. 44: citas breves) y nada se publica más allá de titular, enlace y métricas.

**Videos de YouTube.** `search.list` con 5 términos ("fenómeno El Niño", "Niño costero", "ENFEN", "El Niño Perú", "lluvias costa norte"), `regionCode=PE`, idioma español, mes a mes, orden por fecha y por relevancia, solo la primera página de cada búsqueda (hasta 50 videos): 5 términos × 11 meses × 2 órdenes = 110 búsquedas, repartidas en 2 días por el límite de 100 diarias. Se conserva un video solo si su título o descripción menciona El Niño y además menciona Perú o una región peruana, o su canal es de Perú.

**Región.** Lista de lugares con los ubigeos del INEI (`config/lugares.csv`: 25 departamentos, las provincias de los departamentos con litoral y los distritos de costa norte, costa centro y Lima), agrupados en macro-regiones según el uso del Senamhi:
- Costa norte: Tumbes, Piura, Lambayeque, La Libertad.
- Costa centro: Áncash, Ica.
- Lima: aparte en el análisis (los boletines la tratan de forma inconsistente y dominaría por volumen); para avisos y recomendaciones usa los de costa centro.
- Otros departamentos (costa sur, sierra, selva): "otras regiones".
- Sin mención de lugar: "nacional".

Cada nombre se usa o se excluye **por medición** contra referencias externas (sección regional de RPP, sección local de El Tiempo), no a ojo: así salen "Santa" o "Castilla" y solo entran los distritos medidos (Comas, Chimbote, Máncora…). Las menciones pesan más en el titular, el resumen y el inicio del cuerpo; una nota puede tener varias macro-regiones y sin ninguna es "nacional". El encabezado "LIMA (ANDINA)" no aparece en las notas de 2026 revisadas. Validado con titular y resumen sobre el histórico completo (27-oct-2026, lista congelada): costa norte 96 %, costa centro 93 %, sección Lima 70 %, notas nacionales 83 % "nacional". Definición: [docs/region/definicion.md](region/definicion.md); mediciones: [docs/region/validacion-2026-10-27.md](region/validacion-2026-10-27.md). No hay una definición oficial publicada de estas macro-regiones: la agrupación es un supuesto declarado.

**Avisos del Senamhi.** Entran solo precipitaciones e incremento de temperatura en costa norte y costa centro; quedan fuera friaje, nevadas, selva y sierra sur. Se presentan como "aviso vigente en tu zona", **nunca como causados por El Niño**.

**Corpus oficial.** `python -m radar.oficial.corpus` arma `data/oficial/` (se versiona, ~0,5 MB; la app lo necesita): 19 comunicados (N.° 13-2025, vigente del 1 al 14-ene, y N.° 01 a 18 de 2026), 125 avisos y 834 párrafos con id estable.
- **ENFEN:** el PDF manda sobre la página HTML; número, fecha de emisión (la del PDF, no el `lastmod`), estado, magnitud prevista y mencionadas para la costa (Niño 1+2), plazo y tablas de probabilidad. Sin informes técnicos ni notas técnicas.
- **Senamhi:** precipitaciones e incremento de temperatura (sin llovizna); macro-región y nivel según el polígono oficial del aviso sobre 21 estaciones costeras de referencia (supuesto declarado), con la regla de título y departamentos como respaldo.
- **Vigencia:** un comunicado rige desde su emisión hasta el día anterior al siguiente (el día de cambio se compara con ambos); un aviso aplica desde su emisión hasta su fin, salvo cancelados. Se consulta con `radar.oficial.vigencia.Corpus` (`estado_vigente`, `avisos_aplicables`, `parrafos_vigentes`).
- Se vuelve a correr sin duplicar: solo descarga lo nuevo o cambiado y no empeora el corpus si una fuente falla. Definición: [docs/oficial/definicion.md](oficial/definicion.md); mediciones: [docs/oficial/validacion-2026-10-24.md](oficial/validacion-2026-10-24.md).

**Actores (red de co-mención).**
- ENFEN: IMARPE (preside), SENAMHI, DHN, IGP, ANA, INDECI y CENEPRED (según informe técnico del IMARPE).
- Gestión del riesgo: PCM.
- Gobiernos regionales de las macro-regiones analizadas, verificados en gob.pe.
- Personas: NER, solo las que aparecen con frecuencia.

## Tipo de canal
Sin listas editables por terceros (Wikipedia) ni etiquetado manual: cada canal se clasifica por enlaces verificables desde el sitio oficial de su organización. No existe un registro oficial y completo de medios en el Perú (las licencias del MTC salen en resoluciones sueltas y no cubren medios digitales).

1. **Oficial:** el canal está enlazado desde un sitio `.gob.pe` (dominio reservado al sector público; confirmar en la norma de NIC.pe).
2. **Medio:** el canal enlaza a un sitio web, ese sitio enlaza de vuelta al canal y publica notas con metadatos de noticia (`NewsArticle`/`datePublished`) o tiene sitemap de noticias.
3. **Otros:** todo lo demás.

Para la regla 2 se lee una sola vez la portada del sitio enlazado por cada canal, respetando su `robots.txt`.

Verificado el 23-oct-2026: Senamhi, Indeci, ENFEN, IGP, RPP, Andina, La República e Infobae enlazan su canal desde su sitio. Errores posibles (medio que no enlaza su canal → "otros"; blog con metadatos de noticia → se descarta exigiendo el enlace de vuelta) se revisan cualitativamente con ejemplos y se declaran.

## Evaluación sin etiquetado manual
| Componente | Cómo se valida |
|------------|----------------|
| Índice de discrepancia | Control positivo (notas de Andina que enlazan al PDF del comunicado → distancia baja, sin contradicción) y negativo (notas de otros temas de los mismos medios → distancia alta); separación de ambas distribuciones (AUC), por separado para titulares y cuerpos. |
| Extractor de magnitud (y NLI, cerrado el 8-nov) | **Contradicciones sintéticas** generadas automáticamente desde frases oficiales, con etiqueta conocida: cambio de magnitud ("fuerte" → "extraordinaria"), de alcance ("costa norte" → "todo el Perú") y de plazo ("en verano" → "desde mañana"); las frases oficiales sin cambios son el caso "no contradice". ~20 casos en la prueba de viabilidad y ~200 en la evaluación, separando los que calibran el umbral de los que lo evalúan. Se reporta precisión y exhaustividad. La prueba resultó demasiado fácil para el NLI (≈ 1,00), y la capa 5 se valida con los comunicados y con notas nuevas (C1 a C6, [docs/nlp/discrepancia.md](nlp/discrepancia.md)). |
| Recuperador / agente | Preguntas generadas desde secciones de los comunicados; recall@k, TF-IDF vs. embeddings. Preguntas generadas por plantillas con herramienta correcta conocida: % de herramienta bien elegida; 100 % de citas literales. |
| Modelo de engagement | Partición temporal (entrenar con meses anteriores, probar con los últimos); MAE y R² contra línea base; importancia de variables. |
| Recomendador | Evaluación offline **de la parte basada en contenido, con el filtro de fecha apagado** (con el filtro, acertar el comunicado vigente sería automático): ¿la similitud sola pone primero el comunicado que la nota enlaza (notas de Andina) o el vigente en su fecha? MRR y precision@k, más cobertura y diversidad. Las reglas basadas en conocimiento se validan con pruebas unitarias. |
| Tópicos | Coherencia c_v y comparación del número de tópicos. |
| Sentimiento | Acuerdo (kappa de Cohen) solo entre métodos independientes: pysentimiento y zero-shot. TF-IDF + regresión logística entrenada con las etiquetas de pysentimiento se reporta como línea base "destilada", no como validación (su acuerdo con pysentimiento sería circular). |
| Emociones | Revisión cualitativa con ejemplos; sin cifra de exactitud. |
| Red social | Modularidad de las comunidades y comparación contra una red aleatoria con los mismos grados. |
| Analítica web | Correlación (Spearman) entre discrepancia y engagement; descriptivo, sin causalidad. |

**Limitaciones declaradas:** no hay métrica de exactitud para "detectar alarmismo"; el producto mide cercanía a lo oficial. El recomendador se evalúa solo offline (sin usuarios reales). El modelo de engagement muestra asociación, no causalidad. Google Trends da interés relativo (0-100, normalizado en cada consulta) con ruido de muestreo y puede no tener datos en departamentos pequeños. Las macro-regiones son una agrupación supuesta. El índice de discrepancia solo compara frases con datos (magnitud, estado, fechas); las frases sin datos quedan fuera, porque el NLI no se pudo validar.

## Despliegue
- **Decisión del 2-nov:** el sílabo no exige publicar la app, solo presentar el proyecto (semana 16). La app principal **corre en local** (laptop de 16 GB, sin GPU) y es la que se muestra en la presentación. Una versión pública es opcional y se hace solo si hay una opción gratuita adecuada. Hugging Face Spaces (16 GB) ya no es gratis para apps con cómputo en cuentas personales: requiere PRO. App sin datos personales.
- **Decisión del 19-nov: API en FastAPI e interfaz en React, en lugar de Streamlit.** El usuario principal es un ciudadano, probablemente desde el celular. El semáforo necesita una explicación a medida: la frase, el dato frente al comunicado y de dónde sale el color. El registro de uso debe capturar eventos reales del navegador (páginas, clics, tiempo), que es minería de uso web. Además, cada consulta debe tener un enlace que se pueda compartir. Streamlit es una herramienta de prototipos de datos: vuelve a ejecutar la página en cada interacción, se controla poco su diseño y solo ve lo que pasa en el servidor. Separar la API de la interfaz también permite probarla sola. Para una versión pública, la interfaz se publica como sitio estático y la API necesita un servidor de Python con 1 a 2 GB. En local se arranca con `python -m radar.app` (`http://localhost:8000`); la definición y los resultados están en [docs/app/definicion.md](app/definicion.md).
- Offline: BERTopic, LDA, emociones, modelo de engagement, redes y el procesamiento de todo el corpus. La app carga esos resultados precalculados.
- En la app, solo lo necesario para textos nuevos (semáforo y agente): el modelo de embeddings, más el índice de los textos oficiales en memoria, que se arma al iniciar con los vectores guardados en disco (desde el 23-nov; el arranque bajó de 63 a 16 s, y a 5,5 s con los modelos en ONNX sin torch, con los mismos resultados). ChromaDB no hizo falta con menos de mil párrafos. Los modelos se eligen por calidad, con un límite de memoria de la máquina local; la versión pública, si se hace, usa el embedding liviano (e5-small cuantizado, 0,78 GB).
- En la versión pública, el registro de uso va a un almacenamiento externo si el servidor de la API borra sus archivos al reiniciar.
- La app no usa la clave de YouTube: un video nuevo se analiza pegando su título y descripción. El agente no usa LLM (decisión del 9-nov).
- **Derecho de autor:** de las notas solo se muestra titular, medio, fecha, enlace y nuestras métricas; ningún fragmento del cuerpo (ver "Alcance de datos"). Los comunicados y avisos son textos oficiales (D. Leg. 822, art. 9.b, verificado en el texto consolidado de WIPO Lex) y se pueden mostrar completos, sin alterarlos y citando la fuente.
- Ritmo bajo de peticiones a los medios, para no caer en el "consumo masivo de recursos" que prohíben sus términos.
- **Comentarios de YouTube:** la app nunca muestra comentarios individuales, solo agregados (emociones, redes).

## Organización del trabajo
El trabajo se divide en **dos verticales de punta a punta** en lugar de "datos / modelos": así nadie espera al otro para empezar y cada integrante toca scraping, minería de texto, redes, ML y analítica (los exámenes son individuales).

| | Vertical Noticias | Vertical YouTube |
|---|---|---|
| Scraping | 4 medios (sitemaps, HTML, `robots.txt`) | API de YouTube y exportación de Google Trends |
| Minería de texto | Tópicos y polaridad de las notas | Emociones de títulos y comentarios |
| Redes | Red de enlaces y citas; co-mención de actores | Red social de audiencias; tipo de canal |
| ML | Índice de discrepancia y calibración del semáforo | Modelo de engagement |
| Analítica | Indicadores de los medios; estudio de eventos | KPIs de engagement; interés en Trends |

**Trabajo conjunto:** corpus oficial (ENFEN y Senamhi), preprocesamiento y asignación de región en la semana 1; recomendador, agente y dashboard en las semanas 3-5; conclusiones del informe. Cada integrante escribe las partes de su vertical en cada fase de CRISP-ML(Q).

La asignación de verticales y del coordinador (vocero ante el profesor) está pendiente.

**Evidencia del aporte individual** (directiva de trabajo grupal del sílabo):
- `docs/declaracion-trabajo-grupal.md` con el formato del anexo del sílabo: planificación y funciones al inicio, labor realizada al final.
- `docs/avances/semana-N.md` cada semana, con lo que hizo cada integrante y enlaces a sus commits, más una etiqueta de git por semana.
- Cada integrante hace commits con su propia cuenta; los commits hechos con IA llevan la línea `Co-Authored-By`.

## Calendario (presentación: martes 1-dic-2026)
Pendientes ordenados por prioridad y dependencias, revisados con lo que se va encontrando: `docs/pendientes.md` (retirado en la limpieza del 1-dic; sigue en la etiqueta `respaldo-antes-limpieza`).
Las horas son una estimación orientativa, no un límite.

| Semana | Vertical Noticias | Vertical YouTube | Conjunto | Entregable |
|--------|-------------------|------------------|----------|------------|
| 0 (24-25 oct) | Script de recolección diaria (versión mínima) y primera ejecución | — | Acordar quién lo ejecuta cada día | Primer archivo en `data/urls/` |
| 1 (26 oct – 1 nov) | **Primero:** pruebas de viabilidad de noticias. Luego recuperación del histórico de los 4 medios; enlaces y citas | **Primero:** pruebas de viabilidad de YouTube y Trends. Luego primera descarga de YouTube por API; exportar Trends | Corpus oficial, preprocesamiento, asignación de región, TF-IDF | Resultado de las pruebas (pasa / no pasa) y dataset con fechas, regiones, enlaces y videos |
| 2 (2 – 8 nov) | Red de enlaces y citas; tópicos y emociones de notas | Red social de audiencias; tipo de canal; emociones de videos | Embeddings | Notebooks con resultados |
| 3 (9 – 15 nov) | Índice de discrepancia, semáforo, estudio de eventos | Modelo de engagement, KPIs de analítica web | Recomendador híbrido | Métricas preliminares |
| 4 (16 – 22 nov) | **Corte: vie 20-nov 23:59**, descarga final | **Corte: vie 20-nov 23:59**, descarga final de YouTube y Trends | Agente, dashboard con registro de eventos | Dataset final y producto completo |
| 5 (23 – 29 nov) | Evaluación final e informe de su vertical | Evaluación final e informe de su vertical | Despliegue, monitoreo (script del 27-nov), conclusiones. **Congelamiento: vie 27-nov** (no se agregan funciones) | Producto desplegado e informe final |
| 28 – 30 nov | — | — | Ensayo de la presentación y grabación de respaldo de la demo | Presentación lista |
| Mar 1-dic | — | — | Presentación; sin desarrollo | — |

## Informe: CRISP-ML(Q)
El informe se organiza por las seis fases de Studer et al. (2021), cada una con su control de calidad:

| Fase | Contenido | Control de calidad |
|------|-----------|--------------------|
| 1. Comprensión del negocio y de los datos | Problema, preguntas, fuentes, pruebas de viabilidad | Criterios de pasa / no pasa |
| 2. Preparación de datos | Recolección, limpieza, seudonimización, reglas por sitio. Incluye una sección de **protocolos web** con casos propios: códigos HTTP (403 de Expreso, 503 con `Retry-After` de El Tiempo), reglas por user-agent (RPP), sitemaps y RSS, JSON-LD, API REST con cuotas y verificación de identidad por enlace sitio–canal | Conteos, duplicados, fechas válidas |
| 3. Ingeniería del modelo | Vectores, tópicos, emociones, modelo de engagement, recomendador, agente | Líneas base y comparación de métodos |
| 4. Evaluación | Tabla de evaluación | Controles positivo y negativo, partición temporal |
| 5. Despliegue | Dashboard y agente | Registro de uso de la app |
| 6. Monitoreo y mantenimiento | Re-descarga cada 30 días (regla de YouTube); rendimiento en datos posteriores al corte (simulación, declarada) | Cambios en discrepancia y error en el tiempo |

## Recortes, en orden
1. Transcripciones de YouTube.
2. Efecto comunicado solo con volumen (sin emociones ni engagement).
3. Indicadores secundarios de los medios.
4. Agente sin LLM (enrutador por embeddings); en último caso, solo extractivo.
5. Bajar de 3 a 2 medios nacionales (Andina, como control, y El Tiempo se mantienen).

**Núcleo que no se recorta:** scraping (incluido YouTube), vectores (TF-IDF y embeddings), índice de discrepancia (reglas por dato y distancia), tópicos, polaridad y emociones, modelo de engagement, recomendador, analítica web, red social (o su respaldo de co-mención), estudio de eventos, agente con herramientas (o su respaldo) y dashboard.

## Pruebas de viabilidad (inicio de la semana 1)
- [x] Verificar que las notas traigan enlaces a fuentes oficiales en el HTML. *Andina enlaza al PDF del comunicado; Infobae solo cita en texto → se agregan menciones en texto.*
- [x] Revisar `robots.txt` de esos medios. *Ver "Reglas por sitio".*
- [x] Verificar fechas de publicación. *Las notas traen `datePublished` separado de `dateModified`.*
- [x] Revisar estructura de comunicados y avisos. *Usan macro-regiones, no departamentos; más de 400 avisos en 2026.*
- [x] Contar comentarios de videos de YouTube sobre El Niño **con la API oficial**. *Pasa: en el corte, 154 videos con 30 comentarios o más (umbral 100) → la red social usa YouTube. Ver [docs/youtube/definicion.md](youtube/definicion.md).*
- [x] Revisar en Google Trends si hay datos por departamento de la costa norte (en especial Tumbes) para "El Niño". *G1 pasa en 3 de 4 departamentos; Tumbes tiene pocos datos. G2 no pasa (Tumbes 0,790, umbral 0,80) → su serie es el promedio de dos exportaciones. Ver [docs/youtube/definicion.md](youtube/definicion.md).*
- [x] Revisar términos de uso de los medios. *Todos prohíben reproducir sin autorización; Infobae prohíbe "tratar" el contenido → excluido. Ver "Alcance de datos".*
- [x] Descargar los comunicados ENFEN y probar la extracción de fecha, estado y magnitud con reglas. *Pasa (11/11): fecha, estado y magnitud coinciden con la página de descarga, el anuncio del comunicado anterior y las tablas de probabilidad.*
- [x] Extraer avisos del Senamhi (fecha, tipo, nivel, macro-región) y aplicar el filtro. *No pasa en 2 de 8 criterios: polígono y regla coinciden en 94,8 % y 94,5 % (umbral 95 %). En los 35 desacuerdos falla la regla o es la ambigüedad de Ica, nunca el polígono: se mantiene el polígono y se declara.*
- [x] Probar pysentimiento (polaridad y emociones) sobre ~20 titulares. *No pasa: 97 de 100 titulares salen sin emoción y, cuando el modelo asigna una, casi siempre duda (cambio de dominio, de tuits a titulares). Se aplica el respaldo: en las notas, solo polaridad (31 % NEG); las emociones de los comentarios de YouTube se prueban aparte. Ver [docs/nlp/viabilidad-modelos.md](nlp/viabilidad-modelos.md).*
- [x] Revisar cuánto histórico cubren los sitemaps. *Andina, RPP y La República solo los últimos días; Exitosa completo; los de El Tiempo están congelados desde el 9-oct, pero su API REST es completa. Ver "Cobertura histórica".*
- [x] Probar vías de histórico. *Andina por número de nota (completo), RPP por archivo (~83 %), La República sin vía → excluida, Exitosa como reemplazo.*
- [x] Medir la cobertura del archivo de RPP en otras secciones y fechas. *Pasa: con su paginación y todas las secciones, 99,6 % de 1.128 notas de 7 copias de 2026 de su sitemap en Wayback y 99,5 % de 193 de la recolección diaria; las páginas "live" no están en el archivo.*
- [x] Medir cuántas notas sobre El Niño pierde el filtro por título, usando la recolección diaria. *No pasa: 22,8 % (IC95 13-32 %). Con las candidatas ampliadas (secciones de noticias de RPP y Exitosa, todo Andina y El Tiempo) pierde 2,7 % → se aplica. Ver `docs/noticias/validacion-2026-10-24.md` (retirado en la limpieza del 1-dic; sigue en la etiqueta `respaldo-antes-limpieza`).*
- [x] Asignar macro-región sin etiquetado manual. *Pasa (7 de 7 pruebas): ubigeos del WFS del INEI y nombres decididos por medición; con titular y resumen sobre el histórico completo, costa norte 96 % y costa centro 93 % frente a la sección regional de RPP. Ver [docs/region/validacion-2026-10-27.md](region/validacion-2026-10-27.md).*
- [x] Contar notas sobre El Niño por medio en el período. *Pasa: 2.230 notas del 1-ene al 24-oct (Andina 1.135, RPP 461, Exitosa 337, El Tiempo 297), concentradas de junio a octubre; recalculadas el 31-oct con el texto limpio ([docs/noticias/recalculo.md](noticias/recalculo.md)). El histórico quedó completo: 75.169 notas de los 4 medios, con calidad que pasa (0 duplicados, 99,3 % con el cuerpo bien extraído) y pérdida estimada del filtro de 0 % de enero a octubre (cota conservadora ≈ 11 %). Ver `docs/noticias/validacion-2026-10-24.md` (retirado en la limpieza del 1-dic; sigue en la etiqueta `respaldo-antes-limpieza`).*
- [x] Contar notas de Andina que enlazan al PDF de un comunicado (control positivo). *No pasa: solo 5 notas enlazan el PDF (umbral 20). Con el respaldo del README (número del comunicado citado) son 31 notas sobre 14 comunicados distintos (el ENFEN emitió 18 en 2026) → se usa el respaldo; con las extensiones aprobadas (próximo comunicado, informe técnico), 41 notas sobre 17 comunicados.*
- [x] Probar el NLI con ~20 contradicciones sintéticas. *No pasa (se aplica el respaldo): la prueba sintética es demasiado fácil (≈ 1,00 en cambios explícitos); con notas reales y umbral 0,5 no pasa (22,7-25,8 % de falsas alarmas, umbral 20 %). El intento con pares naturales del ENFEN se cerró el 8-nov sin medir (0 casos que cambian en julio a octubre; mínimo 20). Ver [docs/nlp/discrepancia.md](nlp/discrepancia.md).*
- [x] Memoria de los modelos para la app. *Medido en local (31-oct): con los límites de Community Cloud, el NLI no cabe sin cambiar sus resultados (float32 pasa de 2,7 GB; cuantizado cambia la etiqueta en 25 % de los pares), y el embedding sí (e5-small cuantizado, 0,78 GB). Desde el 2-nov la app principal es local (16 GB): ahí caben los dos modelos en float32, y el límite de Community Cloud solo rige para la versión pública opcional ([docs/nlp/viabilidad-modelos.md](nlp/viabilidad-modelos.md)).*

### Criterios de pasa / no pasa
Heurísticas fijadas antes de correr las pruebas, para no acomodarlas después.

| Prueba | Pasa si… | Si no pasa |
|--------|----------|------------|
| Histórico de noticias | ≥ 3 de los 4 medios con notas recuperables de enero a octubre (validado: los 4 medios; RPP 99,6 % con la paginación de su archivo) | Análisis histórico solo con los medios que lo permiten; los demás desde la recolección diaria; declararlo |
| Filtro por título | Pierde ≤ 20 % de las notas sobre El Niño en la recolección diaria | Ampliar la lista de términos o descargar el cuerpo de más candidatas |
| Volumen de noticias | ≥ 400 notas sobre El Niño en el período entre los 4 medios (heurística para tópicos estables) | Sumar secciones o ampliar términos; tópicos solo a nivel global |
| Control positivo | ≥ 20 notas de Andina que enlazan al PDF de un comunicado | Sumar notas que citan el número del comunicado en el texto ("Comunicado Oficial N.° 12") |
| Videos de YouTube | ≥ 300 videos del período que mencionan El Niño | YouTube deja de ser central; evaluar plan B |
| Comentarios | ≥ 100 videos con ≥ 30 comentarios | Engagement sin comentarios; red social con respaldo de co-mención |
| Red de audiencias | La red canal–canal tiene un componente conectado de ≥ 30 canales | Respaldo de co-mención |
| Tipo de canal | ≥ 70 % de los canales de la muestra se clasifican sin ambigüedad | Revisar las reglas de "Tipo de canal" |
| Google Trends | ≥ 3 de los 4 departamentos de la costa norte con datos en ≥ 50 % de las semanas | Trends solo a nivel nacional |
| pysentimiento | Emociones coherentes en la revisión cualitativa de ~20 titulares | Solo polaridad, aplicada al cuerpo de la nota |
| Comunicados ENFEN | 100 % con fecha a ±1 día de la página de descarga, estado igual al HTML y magnitud extraída; magnitudes del HTML incluidas en las del PDF; acuerdo entre extractores de PDF ≥ 0,98 | Fecha o estado del HTML; magnitud solo de la frase "más probable" y la tabla |
| Avisos Senamhi | 100 % de campos iguales a la tabla; polígono y regla coinciden en ≥ 95 % de los aviso-días; ningún aviso de sierra toca la costa | Macro-región solo por la regla; declararlo |
| NLI | Detecta ≥ 15 de ~20 contradicciones sintéticas sin marcar las frases oficiales sin cambios | Discrepancia solo con distancia y reglas por dato; declararlo. **Aplicado el 8-nov** |
| Asignación de macro-región | Con titular y resumen, frente a la sección regional de RPP: acierto ≥ 85 % y error ≤ 5 % (detalle en docs/region/definicion.md) | Revisar los nombres que causan los errores; Lima con cobertura parcial, declarada |
| Despliegue | La app arranca en local con el embedding cargado; la versión pública es opcional | Versión pública con el embedding liviano |

**Plan B** (reseñas de servicios digitales en Google Play, con estrellas como etiqueta externa): solo si fallan a la vez la prueba de videos y el contraste medios–YouTube.

## Datos y fuentes
- Comunicados oficiales: https://enfen.imarpe.gob.pe/comunicados/ (ENFEN: IMARPE, SENAMHI, DHN, IGP, ANA, INDECI y CENEPRED).
- Avisos meteorológicos: https://www.senamhi.gob.pe/?p=aviso-meteorologico
- Estado al 24-oct-2026: "Alerta de El Niño Costero", comunicado N.° 18-2026 (16-oct), con magnitud extraordinaria prevista para la costa hasta enero de 2027. Confirmar en la fuente antes de citar.
- YouTube Data API v3 (página oficial de cuotas, 23-oct-2026): 10 000 unidades/día; `commentThreads.list`, `videos.list` y `channels.list` cuestan 1 unidad; `search.list` tiene un límite propio de 100 llamadas/día (hasta 50 resultados cada una).
- Google Trends: `pytrends` está archivado (confirmado en GitHub) y el API oficial está en alfa cerrado; se usa la exportación CSV de la web. Cada consulta se normaliza a 0-100 por separado, por eso cada departamento se descarga en una sola consulta que cubra todo el período (datos semanales).
- **No verificado aún:** memoria de la API en Linux (solo para la versión pública opcional; en Windows, 776 MB) y norma de NIC.pe sobre `.gob.pe`.

## Reglas por sitio (revisado del 22 al 24-oct-2026)
| Sitio | Regla |
|-------|-------|
| Andina | `robots.txt` permite todo; usar sitemaps. |
| RPP | Archivo por fecha permitido desde 2021 (`/archivo/` bloqueado solo para años anteriores); `/tema*` bloqueado. Bloquea por completo a Scrapy y bots de IA; usar `requests` con un user-agent honesto, nunca suplantando otro. Términos: prohíben la reproducción "en cualquier soporte" y el consumo masivo de recursos. |
| Exitosa | `robots.txt` permite todo; usar sus sitemaps mensuales y de noticias. Términos: uso personal; prohíben usar el contenido en sitios propios o de terceros sin autorización. |
| La República | **Excluida**: prohíbe `/archivo/`, la paginación y las etiquetas, y no hay otra vía para su histórico. |
| El Tiempo (Piura) | Permite el acceso salvo `/wp-admin/`; usar su API REST (los sitemaps están congelados). Términos: misma redacción que RPP. |
| Infobae | **Excluido**: sus términos prohíben "tratar" el contenido. |
| Expreso | Responde 403: **excluido**. |
| YouTube | Solo la API oficial; `robots.txt` prohíbe `/results`. Borrar o refrescar datos crudos a los 30 días (políticas de la API); guardar agregados y seudónimos. |

## Reglas del proyecto
- **Cero etiquetado manual.** Toda validación usa una referencia externa.
- **Ética de scraping:** `robots.txt`, términos de uso, rate limiting, propósito declarado; sin eludir bloqueos. `requests` + `lxml`; Playwright solo si es imprescindible.
- **Privacidad:** seudonimizar; no guardar nombres de usuario ni identificadores personales.
- **Derecho de autor:** el cuerpo de las notas no se guarda, no se versiona ni se publica; solo titular, enlace, datos derivados y métricas.
- **IA generativa:** se declara su uso y se conserva un registro de prompts en `docs/prompts.md`. En el producto, un LLM solo se usa dentro del agente para elegir herramientas. Los modelos preentrenados de NLP (embeddings, emociones) se usan como herramientas de minería de texto.
- **Comunicación de resultados:** el índice de discrepancia no es un "detector de desinformación" y no se señalan medios ni canales individuales; se reporta por tipo de fuente.

## Decisiones abiertas
Las definiciones de este README son la mejor alternativa evaluada al 24-oct-2026 y pueden cambiar según las pruebas de viabilidad o la opinión del profesor.

## Estructura del repo
```
data/urls/       direcciones de notas por ejecución diaria y registro de sitemaps (SÍ se versiona; sin títulos ni texto)
data/oficial/    corpus oficial: comunicados, avisos, días por macro-región y párrafos (SÍ se versiona; textos oficiales)
data/raw/        comunicados (PDF/HTML), avisos, respuestas de la API de YouTube, CSV de Trends (no se versiona; nunca el cuerpo de las notas)
data/processed/  párrafos oficiales, titulares y resúmenes, enlaces, citas, vectores, resultados de la capa 5 y agregados (no se versiona)
data/registros/  registro detallado de cada ejecución (no se versiona)
config/          listas de referencia editables: regiones.csv, lugares.csv, estaciones_costa.csv
src/radar/       paquete del proyecto (pip install -e ".[dev]")
  config.py      único lugar de rutas, fechas del proyecto, user-agent, ritmo y reintentos
  comun/         compartido: http (robots.txt, reintentos, hosts caídos), archivos, xml, texto, regiones, geo, registro
  recoleccion/   recolector diario (diario) y lectura de data/urls/ (urls)
  oficial/       corpus oficial: enfen, enfen_pdf, senamhi, senamhi_paginas, vigencia, validar, corpus (línea de comandos)
  noticias/      notas de los 4 medios: medios (vías y descarga), nota (lectura en memoria), filtro, rasgos, esquemas,
                 historico y viabilidad (líneas de comando)
  region/        macro-región de notas y videos: lugares (ubigeos del INEI y decisión medida), asignacion, referencias,
                 notas (línea de comandos)
                 (después: youtube/, nlp/, modelos/, app/)
tests/           pruebas por paquete: comun/, recoleccion/, oficial/, noticias/, region/ (HTML sintético, nunca notas reales)
docs/            bibliografía, notas y registro de prompts
docs/recoleccion/ definición de la recolección y validaciones de las fuentes
docs/oficial/    definición y validación del corpus oficial
docs/noticias/   definición del histórico de noticias, texto limpio del cuerpo y validación de sus pruebas
docs/region/     definición y validación de la asignación de macro-región
docs/nlp/        índice de discrepancia: pilotos, decisiones y flujo de NLP por capas
docs/PROYECTO.md    este documento: alcance, pipeline, reglas y decisiones
docs/GUIA-LOCAL.md  comandos para correrlo en local
docs/COMPONENTES.md recorrido por componente
```
