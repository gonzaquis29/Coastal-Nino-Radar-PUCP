# Radar Niño Costero

**¿Qué se dice sobre El Niño costero frente a lo que dice el ENFEN?**

Proyecto del curso INF656 Minería de Datos Web (PUCP). Autores: Gonzalo Sebastián Quispe Ordoñez y Joseph Celso Aparicio Bohorquez.

La app compara un mensaje, un titular o una pregunta con la información **oficial vigente** en cada fecha (comunicados del
ENFEN y avisos del Senamhi). No decide qué es verdad: **mide cercanía a lo oficial** y lleva a la frase oficial que
corresponde. Todo el texto que muestra al ciudadano sale de datos y de citas literales, sin un modelo que redacte.

## Qué se ve

| Pantalla | Qué hace | De dónde sale |
|---|---|---|
| **Mi zona** (`/mapa`) | Avisos del Senamhi de hoy y los dos días siguientes por región, provincia o distrito; cifras y consejos del INDECI | `monitoreo.json` (se actualiza solo) |
| **Revisar un mensaje** (`/`) | Saca los datos de un texto (magnitud, estado, fechas), los compara con el comunicado vigente y muestra la frase oficial | `data/oficial/` |
| **Preguntar** (`/preguntar`) | Responde con avisos, estado vigente o frases literales de los comunicados; dice qué herramienta usó | `data/oficial/` y `monitoreo.json` |
| **El estudio** (`/panorama`) | Cómo se captura y procesa cada fuente, cifras del estudio y pruebas | `resumen.json` y los `validacion.csv` |

## Arquitectura

```mermaid
flowchart LR
    subgraph Fuentes
        SEN["Senamhi, INDECI y USGS"]
        ENF["ENFEN: comunicados en PDF"]
        MED["Andina, RPP, Exitosa y El Tiempo"]
        YT["YouTube (API oficial)"]
    end
    SEN -->|"radar.monitoreo.actualizar (automático)"| MON["data/processed/monitoreo/monitoreo.json"]
    ENF -->|"radar.oficial.corpus (automático si hay uno nuevo)"| OFI["data/oficial/*.csv"]
    MED -->|"radar.noticias.historico (manual)"| NOT["data/processed/noticias/"]
    NOT -->|"radar.nlp.* y radar.region.* (manual)"| NLP["data/processed/nlp/"]
    YT -->|"radar.youtube.descarga (manual)"| YTD["data/raw/youtube/"]
    NLP --> EST["radar.analitica, radar.modelos, radar.redes (manual)"]
    YTD --> EST
    EST --> RES["resultados y validacion.csv"]
    MON --> API
    OFI --> API
    RES -->|"radar.app.resumen"| API["API FastAPI: radar.app"]
    API --> WEB["Interfaz React: web/"]
    ACT["radar.actualizar: avisos, ENFEN y cifras"] -.-> MON
    ACT -.-> OFI
    ACT -.-> RES
```

La API **no pide nada a internet**: solo lee los archivos que dejan los pasos de captura. Lo que corre solo está
marcado como automático; las notas de los medios y YouTube son manuales porque piden horas de lectura y claves.

## Componentes

Cada fila es una carpeta de `src/radar/` (o `web/`). El recorrido con funciones y ejemplos está en
[docs/COMPONENTES.md](docs/COMPONENTES.md).

| Componente | Qué hace | Lee | Produce | Pantalla |
|---|---|---|---|---|
| `radar.monitoreo` | Baja avisos y zonas del Senamhi, notas del INDECI y sismos; calcula el nivel de cada distrito | Senamhi, INDECI, USGS | `data/processed/monitoreo/monitoreo.json` | Mi zona |
| `radar.oficial` | Lee los PDF del ENFEN y los avisos del Senamhi y los separa en párrafos con su vigencia | sitio del ENFEN, Senamhi | `data/oficial/*.csv` | Revisar, Preguntar |
| `radar.nlp` | Saca los datos de un texto, los compara con el comunicado vigente y mide cercanía de tema | `data/oficial/`, el texto | veredicto y cita | Revisar |
| `radar.agente` | Elige una de cuatro herramientas y responde con citas literales, sin LLM | `data/oficial/`, `monitoreo.json` | respuesta con citas | Preguntar |
| `radar.app` | API (FastAPI), textos, cifras, metodología y el actualizador | todo lo anterior | `/api/*`, `resumen.json` | todas |
| `web/` | Interfaz React con mapa SVG propio | `/api/*` | `web/dist/` | todas |
| `radar.actualizar` | Corre avisos, ENFEN y cifras en orden y deja el registro | — | `actualizacion.json` | El estudio |
| `radar.noticias`, `radar.region` | Lee las notas de los 4 medios y les asigna macro-región (manual) | sitemaps de los medios | `data/processed/noticias/` | El estudio |
| `radar.youtube`, `radar.modelos` | Descarga videos y comentarios por la API, y entrena el modelo de interacción (manual) | API de YouTube | `data/raw/youtube/`, resultados | El estudio |
| `radar.redes`, `radar.analitica`, `radar.trends` | Red de citas, estudio de eventos, recomendador y Trends (manual) | notas, videos | CSV de resultados | El estudio |
| `radar.comun`, `radar.config` | Cliente HTTP con `robots.txt` y ritmo, archivos, candado entre procesos, texto y fechas | — | — | — |

## Cómo se obtiene y procesa la data

1. **Captura.** Cada fuente tiene su comando y respeta `robots.txt`, el ritmo por sitio y no evade bloqueos.
   El cuerpo de las notas nunca se guarda: se lee en memoria y solo quedan titular, enlace y datos derivados.
2. **Procesamiento.** Los PDF del ENFEN pasan a párrafos con estado, magnitud y plazo; el texto de un mensaje se parte en
   afirmaciones y cada dato se compara con la historia de comunicados; si no hay datos, se mide la cercanía de tema
   con embeddings. No hay etiquetado manual: todo se valida contra referencias externas.
3. **Resultado.** La API lee los archivos ya calculados y la interfaz los muestra con su fuente.

El detalle de cada paso, con el comando que genera cada archivo, está en [docs/flujo-de-datos.md](docs/flujo-de-datos.md).

## Correrlo en local

Instrucciones completas para Windows (PowerShell) y Linux o Mac en **[docs/GUIA-LOCAL.md](docs/GUIA-LOCAL.md)**. En corto:

```powershell
python -m venv .venv; .venv\Scripts\activate
pip install -e ".[dev,app,youtube]" -c restricciones.txt
cd web; npm ci; npm run build; cd ..
python -m radar.app          # http://localhost:8000
```

## Estado y límites

- Se actualizan solos los avisos (cada 30 minutos) y el ENFEN (se revisa cada 6 horas) mientras la app está abierta.
- Las notas de los medios y YouTube se procesan a mano. En un equipo sin esos archivos, «El estudio» dice «Sin datos» y
  con qué comando generarlos, en lugar de mostrar cifras.
- Preguntar elige entre pocas respuestas fijas; con preguntas muy concretas responde con avisos o párrafos generales.
- No hubo pruebas con usuarios.

## Uso de inteligencia artificial

Se usaron asistentes de IA generativa (Claude, de Anthropic, con Claude Code) para **acelerar la codificación, el análisis
y la documentación**. Las decisiones de diseño, los criterios de validación y la revisión de lo producido fueron de los
integrantes del equipo. Los prompts esenciales están registrados en [docs/prompts.md](docs/prompts.md). La app en sí
**no usa un modelo generativo al responder**: sus respuestas son plantillas con citas literales de los comunicados.

## Documentación

- [docs/GUIA-LOCAL.md](docs/GUIA-LOCAL.md): comandos para correr, probar y actualizar.
- [docs/COMPONENTES.md](docs/COMPONENTES.md): recorrido por componente.
- [docs/flujo-de-datos.md](docs/flujo-de-datos.md): qué comando genera cada dato y qué es automático.
- [docs/PROYECTO.md](docs/PROYECTO.md): alcance, reglas por sitio, criterios de pasa / no pasa y decisiones (era el README).
- `docs/<parte>/definicion.md`: la definición de cada parte, con sus criterios fijados antes de medir.
- [CLAUDE.md](CLAUDE.md): reglas para trabajar en el repo (también las de ética y privacidad).
