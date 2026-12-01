# Guía para correr el proyecto en local

Comandos exactos para Windows (PowerShell) y Linux o Mac. Los marcados **verificado** se corrieron el 1-dic-2026 en la
laptop del proyecto (Windows 11, Python 3.12, Node 24). Los marcados **no verificado aquí** dependen de internet o de
instalar paquetes pesados que ya estaban instalados; GitHub los corre en cada subida (`.github/workflows/pruebas.yml`).

## 1. Requisitos

- **Python 3.11 o más** (el proyecto se midió con 3.13 en GitHub y 3.12 en la laptop).
- **Node 22 o más** y npm, para la interfaz.
- **git**. En Windows, usar PowerShell.
- Internet, para actualizar avisos y comunicados (la app abre sin internet con los últimos datos descargados).

## 2. Entorno de Python

Windows (PowerShell), desde la carpeta del proyecto:

```powershell
python -m venv .venv
.venv\Scripts\activate
python -m pip install -e ".[dev,app,youtube]" -c restricciones.txt
```

Linux o Mac:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[dev,app,youtube]" -c restricciones.txt
```

*No verificado aquí:* la instalación (el entorno de la laptop ya estaba instalado). Si algo se rompe, usar siempre
`.venv\Scripts\python.exe` (Windows) o `.venv/bin/python` (Linux o Mac) en lugar de un `python` global.

El extra `nlp` (spaCy, BERTopic, sentence-transformers…) **no hace falta** para correr la app: solo para procesar las
notas de los medios.

## 3. Modelos de la app (una sola vez)

La app compara textos con embeddings en ONNX, sin torch. Los pesos van en `data/processed/motor-app/`. Si esa carpeta
no existe (equipo nuevo), con internet y el extra `nlp` instalado:

```powershell
python -c "from huggingface_hub import hf_hub_download as d; [d(r, 'onnx/model.onnx') for r in ('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2', 'intfloat/multilingual-e5-small')]"
python -m radar.nlp.motor preparar
```

*No verificado aquí:* en la laptop ya estaba preparado. Deja unos 940 MB en disco.

## 4. Interfaz

```powershell
cd web
npm ci
npm run build
cd ..
```

**Verificado:** `npm run build` (≈1 s; compila TypeScript y deja `web/dist/`). Para desarrollar con recarga
automática: `npm run dev` en otra ventana (Vite reenvía `/api` a `localhost:8000`).

## 5. Abrir la app

```powershell
python -m radar.app
```

**Verificado.** Abre http://localhost:8000 (arranca en unos 4 segundos; la primera pregunta tarda unos 4 más).
Opciones: `--puerto 8001`, `--sin-actualizar` (no baja datos mientras está abierta) y `--horas 3` (cada cuántas horas
corre la actualización completa; por defecto 6). Con la app abierta se actualizan solos los avisos (cada 30 minutos)
y, cada 6 horas, el ENFEN y las cifras. En un equipo sin `monitoreo.json`, la app lo baja sola al abrir.

Comprobar que está viva: `curl http://localhost:8000/api/salud` devuelve `{"listo":true,...}`.

## 6. Actualizar los datos

```powershell
python -m radar.actualizar               # avisos + comunicado nuevo del ENFEN + cifras; ≈40 s
python -m radar.actualizar --solo enfen  # solo uno: monitoreo, enfen o resumen
python -m radar.app.resumen              # solo recalcular las cifras de El estudio
```

**Verificado.** Deja el registro de cada paso en `data/processed/app/actualizacion.json` y el detalle en
`data/registros/`. Si un paso falla, conserva su último dato. Si llega un comunicado nuevo, hay que reiniciar la app.

Para que corra sin la app abierta, ver el ejemplo de tarea programada en `docs/flujo-de-datos.md`, sección M.

## 7. Pruebas

```powershell
python -m ruff format --check src tests   # estilo
python -m ruff check src tests
python -m pytest                          # 804 pruebas, ≈45 s
cd web; npm test; npm run build; cd ..    # 32 pruebas, ≈10 s
```

**Verificado** (todas en verde el 1-dic). Para los textos de la interfaz: `python -m radar.app.textos` regenera
`web/src/generado/textos.json` y hay que repetirlo cada vez que se cambia `src/radar/app/textos.py`.

## 8. Qué datos hacen falta y dónde van

| Carpeta | Contenido | Se versiona | Cómo se obtiene |
|---|---|---|---|
| `data/oficial/` | corpus oficial: comunicados del ENFEN y avisos del Senamhi | sí | `python -m radar.oficial.corpus` (o `radar.actualizar`) |
| `data/urls/` | direcciones de notas por ejecución diaria | sí | `python -m radar.recoleccion.diario` (cerrado el 22-nov) |
| `config/` | listas editables: regiones, lugares, palabras del agente, umbrales | sí | a mano |
| `data/processed/monitoreo/` | avisos y zonas de hoy | no | `python -m radar.monitoreo.actualizar` |
| `data/processed/motor-app/` | modelos ONNX de la app | no | paso 3 |
| `data/processed/app/` | `resumen.json`, `actualizacion.json` y el registro de uso | no | `radar.app.resumen`, `radar.actualizar` |
| `data/processed/noticias/`, `nlp/`, `analitica/`, `youtube/`, `modelos/`, `red/` | resultados del estudio | no | pasos manuales del equipo de recolección |
| `data/raw/` | PDF de comunicados y respuestas de la API (nunca el cuerpo de notas) | no | los mismos comandos de captura |

**Para correr y presentar la app solo hacen falta** `data/oficial/` (ya está en el repo), los modelos del paso 3 y los
avisos (`radar.actualizar`). Sin los resultados de medios y YouTube, «El estudio» dice «Sin datos» y con qué comando
generarlos. Si Joseph los tiene, ejecutar allí `python -m radar.app.resumen` y copiar `data/processed/app/resumen.json`
y las carpetas `data/processed/*` a esta máquina.

Claves (solo para YouTube, nunca en el repo): `YOUTUBE_API_KEY` y `RADAR_YOUTUBE_SAL` en variables de entorno o en un
archivo `.env` de la raíz (ignorado por git).

## 9. Comandos que NO hay que correr antes de presentar

| Comando | Por qué no |
|---|---|
| `git push` a `main` | solo cuando el equipo lo autorice |
| `python -m radar.recoleccion.diario --publicar` | hace pull, commit y push por su cuenta |
| `python -m radar.oficial.corpus` (sin `--solo`) | reescribe todo `data/oficial/`, que está versionado; usar `radar.actualizar` |
| `python -m radar.noticias.historico` (y `--recalcular`) | tarda horas y sin los archivos del equipo empieza de cero |
| `python -m radar.youtube.descarga …` y `radar.youtube.borrar` | gastan cupo de la API; `borrar` elimina datos de más de 30 días |
| `python -m radar.modelos.engagement evaluar` | usa la prueba una sola vez |
| `python -m radar.agente.agente validar`, `radar.app.validar_*`, `radar.nlp.* validar` | son pruebas únicas y reescriben los `validacion.csv` que muestra «Pruebas» |
| `python -m radar.region.lugares` | la lista de lugares ya está congelada (`config/lugares.csv`) |
| `python -m radar.monitoreo.relieve` | la imagen de relieve ya está en el repo |
| `npm run medir` | se retiró el 1-dic (sigue en la etiqueta `respaldo-antes-limpieza`); no corría sin los datos del equipo |

## 10. Problemas frecuentes

- **`python` abre otro Python o falla:** usar el del entorno, `.venv\Scripts\python.exe` o `.venv/bin/python`.
- **El puerto 8000 está ocupado:** `python -m radar.app --puerto 8001`.
- **Mi zona dice que no hay datos:** esperar a que la app baje los avisos (≈2 minutos) o correr `python -m radar.actualizar`.
- **Un cambio en `textos.py` no se ve:** `python -m radar.app.textos` y `npm run build`.
- **La cabecera dice «Reinicia la app»:** entró un comunicado nuevo del ENFEN; cerrar y volver a abrir `python -m radar.app`.
- **Un comando dice «Otro proceso está pidiendo páginas»:** hay otra captura en curso (candado `data/red.lock`);
  esperar o cerrarla.
