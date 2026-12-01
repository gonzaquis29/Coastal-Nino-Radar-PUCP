"""Lo que lee el ciudadano: veredictos, cercanía y ayudas en palabras simples (docs/app/definicion.md, D1).

Es la única fuente de estos textos: la interfaz los muestra tal cual y las pruebas U2, U3 y U6 los revisan.
"""

# Veredicto por dato (capa 5): categoría -> (nivel, ícono, frase corta)
COINCIDE, REVISAR, NO_COINCIDE = "coincide", "revisar", "no_coincide"
VEREDICTO_DATO = {
    "respaldada": (COINCIDE, "✓", "Coincide con el ENFEN"),
    "desactualizada": (REVISAR, "!", "Usa un dato anterior del ENFEN"),
    "sin_respaldo": (REVISAR, "!", "El ENFEN no dice eso"),
    "mas_certeza": (REVISAR, "!", "Lo afirma con más seguridad que el ENFEN"),
    "otra_escala": (REVISAR, "!", "Usa otra escala que la del ENFEN para la costa"),
    "contradice": (NO_COINCIDE, "✕", "No coincide con el ENFEN"),
    "otra_fuente": (None, "·", "Lo dice otra fuente, no el ENFEN"),
}
# Del más grave al menos grave: la frase del resultado general sale de la categoría más grave presente
GRAVEDAD = ("contradice", "desactualizada", "sin_respaldo", "mas_certeza", "otra_escala", "respaldada")

RESUMEN_DATOS = {
    COINCIDE: "Los datos que da este texto coinciden con el comunicado vigente del ENFEN.",
    REVISAR: "Algunos datos de este texto no son los del comunicado vigente del ENFEN. Revisa por qué.",
    NO_COINCIDE: "Al menos un dato de este texto no coincide con el comunicado vigente del ENFEN.",
}
AVISO_NO_COINCIDE = "Una máquina leyó la frase y puede fallar. Antes de concluir, mira la comparación."

DATO = {"magnitud": "Magnitud", "estado": "Estado", "fecha": "Fechas", "certeza": "Seguridad"}
ESTADO = {"no_activo": "No activo", "vigilancia": "Vigilancia", "alerta": "Alerta"}
# La regla de magnitud de la interfaz (sección 11), de menor a mayor
MAGNITUDES = ("Débil", "Moderada", "Fuerte", "Extraordinaria")

# Sin datos comparables: cercanía, nunca un veredicto (D1). Sección 11: el título dice que no hay un dato que revisar
# y la cercanía queda como una línea chica, para que nadie la lea como «coincide».
CERCANIA = {"cercano": "Alta", "intermedio": "Media", "lejano": "Baja"}
SIN_DATO_TITULO = "No trae un dato que podamos comparar"
SIN_DATOS = (
    "No reconocimos un dato que podamos comparar: qué tan fuerte será, su estado o sus fechas. "
    "Por eso no decimos si coincide."
)
CERCANIA_FRASE = {
    "cercano": "Habla del mismo tema que el comunicado del ENFEN. Eso no lo hace cierto.",
    "intermedio": "Habla en parte del mismo tema que el comunicado del ENFEN. Eso no lo hace cierto.",
    "lejano": "Habla de otro tema que el comunicado del ENFEN.",
}
INSUFICIENTE = "El texto es muy corto para compararlo. Pega el titular completo o el mensaje."
# Sección 9: el texto no trata del tema; sin medidor, sin color y sin ícono (U6)
FUERA_DE_TEMA = "Este texto no parece hablar de El Niño, del mar ni del clima."
FUERA_DE_TEMA_AYUDA = "Si sí habla de eso, pega la nota completa."

INTERESES = {
    "pesca": "Pesca y mar",
    "lluvias": "Lluvias, ríos y huaicos",
    "calor": "Calor",
    "prevencion": "Prevención y emergencias",
}
MACROREGIONES = {"costa_norte": "Costa norte", "costa_centro": "Costa centro", "lima": "Lima y Callao"}
# nombres de departamento que el ubigeo escribe sin tilde
CON_TILDE = {"Ancash": "Áncash", "Apurimac": "Apurímac", "Huanuco": "Huánuco", "Junin": "Junín",
             "San Martin": "San Martín"}  # fmt: skip

# Preguntar: la respuesta en palabras simples. El texto del agente (radar.agente) es para su evaluación y no se
# muestra: trae fechas AAAA-MM-DD, ids y nombres internos. Las llaves se llenan en radar.app.servicio.
PREGUNTAR = {
    "estado": "Al {fecha}, el ENFEN dice: {estado}. Lo dijo en su comunicado N.° {numero}, del {emision}.",
    "estado_sin": "No hay un comunicado del ENFEN para el {fecha}.",
    "magnitud": "El ENFEN cree que su fuerza puede llegar a {magnitud}.",
    "avisos": "\nAvisos del Senamhi para tu zona ({region}):\n{avisos}",
    "aviso": "• N.° {numero}, de {titulo}, con nivel {nivel}",
    "aviso_hasta": ", hasta el {fin}",
    "avisos_pais": "\nAvisos del Senamhi en todo el Perú:\n{avisos}\nElige tu región para ver solo los tuyos.",
    "sin_avisos_pais": "\nNo tenemos avisos del Senamhi en el país ese día.",
    "pais": "Todo el Perú",
    "sin_avisos": "\nNo tenemos avisos del Senamhi para tu zona ({region}) ese día.",
    "buscar": "Esto dicen los textos oficiales al {fecha}:",
    "buscar_sin": "No hay textos oficiales para el {fecha}.",
    "recomendar": "Para {interes} en tu zona ({region}), esto dice el ENFEN al {fecha}:",
    "recomendar_sin_zona": "El ENFEN no da consejos para {lugar}. Te dejamos lo que dice para {region} al {fecha}:",
    "medir_verde": "Los datos de ese texto coinciden con el comunicado del ENFEN.",
    "medir_amarillo": "Ese texto usa un dato anterior o que el ENFEN no dice. Mira el texto oficial.",
    "medir_rojo": "Ese texto tiene un dato distinto al del comunicado del ENFEN. Mira el texto oficial.",
    "medir_cercania": (
        "No hallamos un dato para comparar en lo que escribiste. Su cercanía de tema con el ENFEN es {banda}."
    ),
    "medir_corto": "Es muy corto para compararlo. Pega el mensaje completo en «Revisar un mensaje».",
    "mas_cercano": "Esto es lo oficial más parecido:",
}

# Panorama F (YouTube): tipos de canal y la respuesta de W2 en palabras (docs/analitica/web.md, sección 6)
TIPOS_CANAL = {"medio": "Medios", "oficial": "Instituciones oficiales", "otros": "Otros canales"}
CERCANIA_ES_TEMA = "La cercanía mide si un video habla del mismo tema que el ENFEN, no si está de acuerdo con él."
RESPUESTA_YOUTUBE = {
    "sí": "Sí. Dentro de un mismo canal, los videos que hablan de otro tema que el ENFEN tienen algo más de"
    " interacción.",
    "no": "No. Dentro de un mismo canal, la interacción no cambia con la cercanía al ENFEN.",
    "no concluyente": "No se puede decir. Los datos no alcanzan para saber si la interacción cambia con la cercanía.",
}

# U2: no aparecen en Verificar ni en Preguntar
JERGA = ("capa", "distancia", "coseno", "umbral", "auc", "nli", "embedding", "origen", "percentil")
# U6: nunca en un resultado sin datos
PROMESAS = ("correcto", "verdadero", "falso", "verdad")

# Cifras de la prueba externa de 2025 (docs/app/definicion.md, 13.7): 21 de 333 en corto y 15 de 90 en cuerpo
LIMITACION_ALTA = (
    "Un texto de otro tema puede salir con «Alta». Pasa más si es largo o usa palabras de emergencias o del clima: en"
    " una prueba con textos así, fueron 6 de cada 100 cortos y 17 de cada 100 largos."
)
LIMITACIONES = (
    "La app mide cercanía con lo oficial; no dice si un texto es verdadero o falso.",
    "Solo se comparan las frases con datos (magnitud, estado o fechas); el 74 % de las notas no los trae.",
    "Una lectura automática puede equivocarse: por eso cada resultado muestra la frase y el dato comparados.",
    "Las macro-regiones son una agrupación supuesta; Google Trends da interés relativo y Tumbes tiene pocos datos.",
    "No hubo pruebas con usuarios: la única evidencia de uso es el registro anónimo de esta app.",
    LIMITACION_ALTA,
)


def textos_del_ciudadano():
    """Todos los textos de Verificar y Preguntar que vienen de la API (para U2, U3 y U6)."""
    salida = [v[2] for v in VEREDICTO_DATO.values()] + list(RESUMEN_DATOS.values()) + [AVISO_NO_COINCIDE]
    salida += list(CERCANIA_FRASE.values()) + [
        SIN_DATO_TITULO,
        SIN_DATOS,
        INSUFICIENTE,
        FUERA_DE_TEMA,
        FUERA_DE_TEMA_AYUDA,
    ]
    salida += list(PREGUNTAR.values())
    return salida


# ---------------------------------------------------------------- interfaz (web/)
# Etiquetas, ayudas y mensajes de las pantallas. `python -m radar.app.textos` los escribe en
# web/src/generado/textos.json, que la interfaz importa: así no hay textos del ciudadano fuera de este módulo.
# Las llaves {x} se rellenan en la interfaz con datos de la API.
INTERFAZ = {
    "comun": {
        "marca": "Radar Niño Costero",
        "lema": "Compara lo que circula sobre El Niño con lo que dice el ENFEN",
        "marca_corta": "Radar",
        "nav_verificar": "Revisar un mensaje",
        "nav_mapa": "Mi zona",
        "nav_preguntar": "Preguntar",
        "nav_panorama": "El estudio",
        "nav_glosario": "¿Qué es el ENFEN?",
        "ayuda": "Ayuda",
        "avisos_al": "Avisos: {fecha}, {hora}",
        "enfen_al": "ENFEN N.° {numero}, del {fecha}",
        "fallo_descarga": "La última descarga falló en parte. Ves el último dato que sí llegó.",
        "datos_viejos": "Los avisos son de hace más de dos horas. Revisa tu conexión.",
        "enfen_atrasado": "El ENFEN anunció un comunicado para el {fecha} y aún no está cargado.",
        "nav_metodologia": "Cómo lo hicimos",
        "nav_principal": "Secciones",
        "tema": "Tema",
        "tema_sistema": "Como el sistema",
        "tema_claro": "Claro",
        "tema_oscuro": "Oscuro",
        "saltar": "Ir al contenido",
        "arrancando": "La app se está abriendo. Espera un poco.",
        "sin_conexion": "No hay conexión. Revisa tu internet y prueba otra vez.",
        "error": "Algo salió mal. Inténtalo otra vez.",
        "reintentar": "Reintentar",
        "cargando": "Cargando…",
        "fuente": "Fuente",
        "comunicado": "Comunicado N.° {numero} del ENFEN, {fecha}",
        "abrir_fuente": "Abrir la fuente oficial",
        "pie": "Hecho con datos públicos del ENFEN, el Senamhi y cuatro medios. No reemplaza los avisos oficiales.",
        "cerrar": "Cerrar",
    },
    # Sección 11: las palabras que no todos conocen; se abren al tocarlas y desde el menú
    "glosario": {
        "titulo": "Palabras que usamos",
        "abrir": "Qué quiere decir {termino}",
        "enfen_titulo": "¿Qué es el ENFEN?",
        "enfen": "Es la comisión del Estado peruano que estudia El Niño. Vigila el mar y el aire, y cada pocas semanas"
        " publica un comunicado oficial. Ahí dice si hay alerta, qué tan fuerte puede ser y hasta cuándo.",
        "enfen_miembros": "Lo forman el IMARPE, el Senamhi, la Marina, el IGP, la ANA y el Indeci, entre otros.",
        "enfen_corto": "el grupo del Estado que vigila el mar",
        "senamhi_titulo": "¿Qué es el Senamhi?",
        "senamhi": "Es el servicio de meteorología del Perú. Publica avisos de lluvia, calor o viento para cada zona."
        " El color del aviso dice qué tan grave es el peligro.",
        "nino_titulo": "¿Qué es El Niño costero?",
        "nino": "Es cuando el mar frente a Perú y Ecuador se calienta más de lo normal. Trae lluvias fuertes a la"
        " costa norte y cambia la pesca.",
        "magnitud_titulo": "¿Qué es la magnitud?",
        "magnitud": "Dice qué tan fuerte puede ser El Niño. El ENFEN usa cuatro niveles: débil, moderada, fuerte y"
        " extraordinaria.",
        "estados_titulo": "¿Qué quieren decir los estados?",
        "estados": "El ENFEN usa tres estados. No activo: no hay El Niño. Vigilancia: puede llegar en los próximos"
        " meses. Alerta: ya empezó o está por empezar.",
    },
    "verificar": {
        "titulo": "Hoy en tu zona",
        "hoy": "Hoy, {fecha}",
        "zona": "Tu zona",
        "tu_zona": "Tu zona: {zona}",
        "estado_titulo": "Estado de El Niño costero",
        "estado_de": "Estado de",
        "nino_costero": "El Niño costero",
        "magnitud_titulo": "Magnitud prevista",
        "lo_dice": "Lo dice el",
        "leer_comunicado": "Leer el comunicado",
        "marca_enfen": "Prevista por el ENFEN",
        "marca_texto": "Tu mensaje",
        "mensaje_titulo": "¿Te llegó un mensaje?",
        "paso_zona": "1. ¿Dónde estás?",
        "paso_mensaje": "2. Pega el mensaje",
        "paso_resultado": "3. El resultado",
        "en_zona": "{lugar} entra en la zona «{zona}» del ENFEN y de sus consejos.",
        "sin_zona": "Se compara igual en todo el país. El ENFEN da consejos para la costa norte, el centro y Lima.",
        "avisos_lugar": "Avisos del Senamhi hoy en {lugar}",
        "sin_avisos_lugar": "El Senamhi no tiene avisos para este lugar hoy.",
        "avisos_solo_hoy": "Los avisos por lugar solo se muestran para la fecha de hoy.",
        "ver_en_mapa": "Ver {lugar} en el mapa",
        "ejemplos": "O prueba con un ejemplo:",
        "ejemplo_a": "Mismo dato",
        "ejemplo_a_texto": "El ENFEN prevé que El Niño costero tenga una magnitud extraordinaria en la costa norte.",
        "ejemplo_b": "Dato distinto",
        "ejemplo_b_texto": "El Niño costero será débil este verano en la costa norte.",
        "ejemplo_c": "Sin datos",
        "ejemplo_c_texto": "Dicen que el mar está caliente y habrá lluvias fuertes en Piura.",
        "espera": "Aquí verás cómo se compara tu mensaje. Puede salir así:",
        "puede_coincide": "Coincide",
        "puede_coincide_texto": "Sus datos son los del comunicado vigente.",
        "puede_revisar": "Para revisar",
        "puede_revisar_texto": "Usa un dato anterior o algo que el ENFEN no dice.",
        "puede_no": "No coincide",
        "puede_no_texto": "Dice algo distinto al comunicado.",
        "puede_sin": "Sin datos que comparar",
        "puede_sin_texto": "Te mostramos la parte oficial más parecida.",
        "oficial_hoy": "Lo oficial hoy",
        "oficial_fecha": "Lo oficial ese día",
        "dato_estado": "Estado",
        "dato_magnitud": "Magnitud prevista",
        "dato_plazo": "Se espera",
        "dato_fuente": "Comunicado",
        "probar": "Probar con:",
        "frase_oficial": "La frase oficial",
        "consejos_para": "Qué hacer en {lugar}",
        "consejos_tu_zona": "Qué hacer en tu zona",
        "borrar": "Borrar y probar otro",
        "al_dia": "Al {fecha}",
        "oficial_sin_zona": "Elige tu zona para ver lo que dice hoy el ENFEN.",
        "mensaje_ayuda": "Pégalo y lo comparamos con lo último que dijo el ENFEN.",
        "tu_mensaje": "Tu mensaje",
        "elige_zona": "¿En qué zona estás?",
        "elige_zona_ayuda": "La guardamos en este equipo para la próxima vez.",
        "cambiar_zona": "Cambiar zona",
        "magnitud_prevista": "magnitud prevista: {magnitud}",
        "sin_comunicado": "No hay un comunicado del ENFEN para esa fecha.",
        "avisos": "{n} avisos del Senamhi",
        "aviso_uno": "1 aviso del Senamhi",
        "sin_avisos": "Sin avisos del Senamhi",
        "avisos_titulo": "Avisos del Senamhi para tu zona",
        "nivel_aviso": "Nivel {nivel}",
        # Sección 15: el nivel va en la escala de los 4 del Senamhi (verde, amarillo, naranja y rojo)
        "nivel_escala": "{nombre} · {posicion} de 4",
        "nivel_escala_lectores": "Nivel {nombre}: {posicion} de 4 en la escala del Senamhi",
        "nivel_amarillo": "Amarillo",
        "nivel_naranja": "Naranja",
        "nivel_rojo": "Rojo",
        "avisos_del": "Avisos del",
        "para_tu_zona": "para tu zona",
        "aviso_hasta": "hasta el {fin}",
        "cuadro": "Pega aquí el mensaje o titular",
        "cuadro_ayuda": "Puede ser un titular, un mensaje de WhatsApp o una nota completa.",
        "boton": "Comparar con el ENFEN",
        "verificando": "Comparando…",
        "otra_fecha": "¿El mensaje es antiguo?",
        "fecha": "¿Qué día llegó?",
        "fecha_hoy": "Usar la fecha de hoy",
        "vacio": "Pega un texto para verificarlo.",
        "ver_por_que": "Ver por qué",
        "ocultar": "Ocultar el detalle",
        "lo_que_dice_texto": "Lo que dice el texto",
        "lo_que_dice_enfen": "Lo que dice el ENFEN",
        "dato_anterior": "Ese dato es del Comunicado N.° {numero} ({fecha}).",
        "ver_mas": "Ver {n} frases más",
        "linea_titulo": "Últimos comunicados del ENFEN",
        "vigente": "vigente",
        "de_aqui": "el dato viene de aquí",
        "cercania_medidor": "Qué tanto habla del mismo tema que el ENFEN",
        "baja": "Baja",
        "media": "Media",
        "alta": "Alta",
        "oficial_titulo": "Lo que sí dice el ENFEN",
        "oficial_ayuda": "Es la parte del comunicado más parecida a tu mensaje, copiada tal cual.",
        "que_hacer": "Qué hacer en tu zona",
        "que_te_interesa": "¿Qué te interesa?",
        "recomendacion": "Recomendación oficial",
        "nota_reciente": "Un medio que dice lo mismo que el ENFEN",
        "sin_que_hacer": "No hay consejos del ENFEN para este tema hoy.",
        "compartir": "Compartir",
        "copiado": "Copiamos el texto y el enlace. Pégalos donde quieras.",
        "compartir_texto": "Lo revisé en Radar Niño Costero: {titulo}. Según el Comunicado N.° {numero} del ENFEN"
        " ({fecha}).",
        "compartir_sin_comunicado": "Lo revisé en Radar Niño Costero: {titulo}.",
        "nueva": "Comparar otro mensaje",
    },
    "mapa": {
        "titulo": "Mapa de avisos",
        "situacion": "Situación",
        "peru": "Perú",
        "distritos_de": "de {total} distritos con aviso",
        "sin_nivel_dia": "Sin avisos del tiempo",
        "magnitud_prevista": "Magnitud prevista",
        "en_mapa": "Ver en el mapa",
        "cronograma": "Cronograma",
        "buscar": "Busca tu distrito o departamento",
        "sin_lugar": "No encontramos ese lugar",
        "departamento": "Departamento",
        "actualizado": "Datos del {fecha}",
        "peligros": "Peligro",
        "dias": "Día",
        "todo": "Todos",
        "lluvias": "Lluvias",
        "calor": "Calor",
        "viento": "Viento",
        "frio": "Frío",
        "oleaje": "Oleaje",
        "otro": "Otros",
        "sismo": "Sismos",
        "hoy": "Hoy",
        "manana": "Mañana",
        "un_aviso": "1 aviso",
        "n_avisos": "{n} avisos",
        "rojos": "{avisos}, {n} de nivel rojo",
        "sin_avisos_dia": "Sin avisos publicados para este día",
        "ayuda": "Busca tu distrito o toca el mapa. Verás el nivel que le toca y qué hacer.",
        "toca_aviso": "Toca un aviso para ver su zona",
        "ver_senamhi": "Senamhi, aviso {numero}",
        "leer": "Leer el texto oficial",
        "todo_peru": "Ver todo el Perú",
        "nivel_hoy": "Nivel {nivel} hoy",
        "sin_nivel": "Sin avisos del tiempo hoy",
        "en_distrito": "En tu distrito: {peligros}.",
        "en_departamento": "Lo más alto en el departamento: {peligros}. Busca tu distrito para saber su nivel.",
        "fuera_distrito": "Tu distrito no está en las zonas de hoy.",
        "fuera_departamento": "Las zonas de hoy no tocan este departamento.",
        "sube": "Sube a {nivel}: {dia}",
        "sin_poligono": "El Senamhi aún no publicó la zona de este aviso.",
        "vigentes": "Vigentes hoy",
        "proximos": "Próximos días",
        "que_hacer": "Qué hacer",
        "sin_que_hacer": "Las fuentes no publican consejos para los avisos de esta zona.",
        "indeci": "INDECI, nota original",
        "nino": "El Niño costero",
        "nino_texto": "{estado}. Magnitud prevista: {magnitud}.",
        "nino_fuera": "La app sigue a El Niño en la costa norte, la costa centro y Lima.",
        "comunicado": "Comunicado N.° {numero} del ENFEN",
        "comparar": "Comparar un mensaje",
        "preguntar": "Hacer una pregunta",
        "sismos_cerca": "Sismos a menos de 200 km",
        "sismos_titulo": "{n} sismos en 30 días",
        "sismos_ayuda": "De magnitud 3,5 o más, en el Perú y cerca. Son datos del USGS: los del IGP pueden variar.",
        "sin_sismos": "El USGS no registra sismos de magnitud 3,5 o más cerca en los últimos 30 días.",
        "sismo_reciente": "Sismo reciente",
        "ver_usgs": "Ver en el USGS",
        "magnitud": "Magnitud",
        "cuando": "Cuándo",
        "donde": "Dónde",
        "a_km": "a {km} km",
        "leyenda_sismo": "Sismo de 5,5 o más, 7 días",
        "leyenda_sismos": "A mayor círculo, mayor magnitud",
        "notas": "Notas del INDECI",
        "fuentes": "De dónde salen los datos",
        "volver": "Volver",
        "fuentes_intro": "Cada dato se descarga de una web pública y lleva el enlace a su fuente.",
        "fuente_avisos": "Avisos del Senamhi",
        "fuente_zonas": "Zonas de los avisos, del Senamhi",
        "fuente_notas": "Notas del INDECI",
        "fuente_sismos": "Sismos del USGS",
        "ultima": "Última descarga: {fecha}. {n} registros.",
        "fallo": "Falló el intento del {fecha}. Se muestra el último dato.",
        "fuentes_nivel": "El nivel de tu distrito sale de un punto de referencia. En un distrito grande puede variar.",
        "fuentes_limites": "Límites: IGN y OCHA, por geoBoundaries (CC BY 3.0 IGO).",
        "fuentes_peligro": "El peligro de cada aviso se asigna con palabras de su título.",
        "pie": "Reúne lo que publican las fuentes. No predice ni reemplaza los avisos oficiales.",
        "sin_datos": "El mapa todavía no tiene datos. Hay que descargarlos en este equipo.",
        "enlace_hoy": "Ver el mapa de avisos por distrito",
        "enlace_hoy_ayuda": "El mapa puede traer avisos más nuevos que esta lista.",
    },
    "zona": {
        "titulo": "Mi zona",
        "peru": "Perú",
        "todo_pais": "Todo el país",
        "region": "Región",
        "provincia": "Provincia",
        "distrito": "Distrito",
        "provincia_de": "Provincia de {dep}",
        "distrito_de": "Distrito de {prov}, {dep}",
        "regiones": "Regiones",
        "provincias_de": "Provincias de {dep}",
        "distritos_de": "Distritos de {prov}",
        "n_lugares": "{n} lugares",
        "hoy": "Hoy",
        "manana": "Mañana",
        "manana_corto": "Mañ.",
        "aviso_4": "Aviso rojo",
        "aviso_3": "Aviso naranja",
        "aviso_2": "Aviso amarillo",
        "aviso_0": "Sin avisos",
        "corto_4": "Rojo",
        "corto_3": "Naranja",
        "corto_2": "Amarillo",
        "corto_0": "Sin aviso",
        "letra_4": "R",
        "letra_3": "N",
        "letra_2": "A",
        "letra_0": "–",
        "oficial_4": "extremo",
        "oficial_3": "fuerte",
        "oficial_2": "moderado",
        "aviso_por": "{aviso} por {causas}",
        "y": "y",
        "lluvias": "lluvias",
        "calor": "calor",
        "viento": "viento",
        "frio": "frío",
        "oleaje": "oleaje",
        "otro": "otros peligros",
        "hasta": "Hasta el {fecha}",
        "otro_dia": "El Senamhi no tiene avisos para este lugar ese día.",
        "intro": "Mira qué avisos del Senamhi tocan tu lugar. Cámbialo con las listas, el buscador o el mapa.",
        "elige_cifras": "Elige una región para ver temperaturas y lluvias previstas.",
        "sin_cifras": "Los avisos de este lugar no traen cifras para ese día.",
        "estado_nino": "Estado: {estado}",
        "max_rango": "Máx. {a} °C",
        "min_rango": "Mín. {a} °C",
        "como_nivel": "Cómo se decide el nivel",
        "valores": "Valores previstos",
        "zona_cifras": "Zona de las cifras",
        "maxima": "Temperatura máxima",
        "minima": "Temperatura mínima",
        "lluvia": "Lluvia en 24 horas",
        "viento_valor": "Viento",
        "sin_cifra": "El aviso no da cifra",
        "sin_aviso_medida": "Sin aviso",
        "origen_cifra": "Aviso {numero}, {zona}",
        "cifras_nota": "Cifras para zonas amplias, no solo para {sitio}.",
        "proximos": "Próximos días",
        "rango": "{bajo} a {alto} °C",
        "sin_temperaturas": "Sin cifras",
        "sin_avisos": "Sin avisos",
        "avisos": "Avisos del Senamhi",
        "avisos_n": "Avisos del Senamhi ({n})",
        "leer_aviso": "Leer el aviso {numero}",
        "no_hay_avisos": "No hay avisos para {dia}.",
        "que_hacer": "Qué hacer, según INDECI",
        "fuente": "Fuente",
        "sin_consejos": "El INDECI no dio consejos para estos avisos en los últimos días.",
        "elige_region": "Elige tu región para ver qué hacer.",
        "buscar": "Buscar lugar ( / )",
        "buscar_etiqueta": "Buscar región, provincia o distrito",
        "no_encontrado": "No encontramos ese lugar. Revisa cómo está escrito o elígelo en las listas.",
        "todo_peru": "Todo el Perú",
        "primero_region": "Primero elige una región",
        "primero_provincia": "Primero elige una provincia",
        "subir": "Subir un nivel (Esc)",
        "ver_peru": "Ver todo el Perú",
        "acercar": "Acercar",
        "alejar": "Alejar",
        "centrar": "Centrar",
        "mapa": "Mapa de avisos",
        "mapa_ayuda": "Mapa: toca un lugar para acercarte",
        "nino": "El Niño costero",
        "magnitud": "Magnitud prevista:",
        "comunicado": "ENFEN, comunicado N.° {numero} del {fecha}.",
        "no_es_nino": "Un aviso del tiempo no significa que lo cause El Niño.",
        "sin_comunicado": "No se pudo leer el último comunicado del ENFEN.",
        "revisar": "Revisar un mensaje",
        "actualizados": "Datos actualizados",
        "guia_titulo": "Cómo se decide el nivel de un aviso",
        "guia_intro": (
            "El nivel lo asigna el Senamhi, no esta aplicación. Compara lo pronosticado con lo registrado en años"
            " anteriores. Por ejemplo, en lluvia el rojo es un valor que solo el 1 % de los registros supera."
        ),
        "guia_umbrales": "Umbrales por fenómeno",
        "guia_fenomeno": "Fenómeno",
        "guia_lluvia": "Lluvia y llovizna, acumulado en 24 horas",
        "guia_calor": "Aumento de temperatura",
        "guia_frio": "Descenso de temperatura",
        "guia_viento_norte": "Viento, costa norte (km/h)",
        "guia_viento_centro": "Viento, costa centro (km/h)",
        "guia_viento_sur": "Viento, costa sur (km/h)",
        "p90_95": "Supera al 90 % de los registros",
        "p95_99": "Supera al 95 %",
        "p99": "Supera al 99 %",
        "p10_5": "Más bajo que el 90 % de los registros",
        "p5_1": "Más bajo que el 95 %",
        "p1": "Más bajo que el 99 %",
        "guia_fuente": (
            "Fuente: Senamhi, procedimiento PR-DMA-002 «Elaboración de avisos meteorológicos», versión 02, "
            "aprobado en enero de 2024."
        ),
        "guia_documento": "Ver documento",
        "guia_cifras_titulo": "De dónde salen las cifras",
        "guia_cifras": (
            "Se copian del texto de cada aviso y valen para toda una zona (por ejemplo, la costa norte), no para "
            "un distrito. «Sin cifra» significa que ningún aviso la menciona, no que el valor sea cero."
        ),
        "guia_uso_titulo": "Cómo usar la pantalla",
        "guia_uso": (
            "Elige tu lugar en las listas, en el buscador o tocando el mapa. Tecla / para buscar y Esc para " "volver."
        ),
        "guia_limite": (
            "El nivel de un distrito se toma en su punto de referencia dentro del mapa oficial. En distritos "
            "grandes puede variar. Esta app no reemplaza los avisos oficiales."
        ),
        "entendido": "Entendido",
    },
    "proposito": {
        "verificar_titulo": "Revisar un mensaje",
        "verificar_para": "Pega un mensaje sobre El Niño y mira si sus datos son los del último comunicado del ENFEN.",
        "preguntar_titulo": "Preguntar",
        "preguntar_para": "Te damos los avisos del Senamhi y lo que dice el ENFEN, con sus mismas frases.",
        "estudio_titulo": "El estudio",
        "estudio_para": "De dónde sale cada dato, qué encontramos y cómo lo comprobamos.",
    },
    "preguntar": {
        "titulo": "Pregunta sobre El Niño costero",
        "cuadro": "Escribe tu pregunta",
        "zona_respuestas": "Respuestas para",
        "boton": "Preguntar",
        "pensando": "Buscando en los comunicados…",
        "ejemplos": "Puedes empezar por una de estas:",
        "recientes": "Tus preguntas",
        "como": "Cómo respondió",
        "h_estado_vigente": "estado vigente y avisos",
        "h_buscar_oficial": "búsqueda en los textos oficiales",
        "h_recomendar": "recomendaciones oficiales",
        "h_medir_discrepancia": "comparación con el ENFEN",
        "h_fuera_de_alcance": "pregunta de otro tema",
        "mas_citas": "Ver más citas ({n})",
        "grupo_hoy": "Qué pasa hoy",
        "grupo_pronostico": "Qué se espera",
        "grupo_hacer": "Qué hacer",
        "ejemplo_4": "¿Qué pronostican las lluvias para el verano?",
        "ejemplo_5": "¿Qué avisos hay hoy en Piura?",
        "ejemplo_6": "¿Qué recomienda el ENFEN?",
        "ver_mi_zona": "Para el aviso de tu distrito, mira Mi zona",
        "ir_revisar": "Para comparar un mensaje, usa Revisar un mensaje",
        "ejemplo_1": "¿Hay alerta en Lima?",
        "ejemplo_2": "¿Qué dice el ENFEN sobre la pesca?",
        "ejemplo_3": "¿Qué magnitud se espera en la costa norte?",
        "entendido": "Así leímos tu pregunta",
        "entendido_ayuda": "Si algo no es lo que querías, cámbialo y vuelve a preguntar.",
        "zona": "Zona",
        "fecha": "Fecha",
        "tema": "Tema",
        "repetir": "Preguntar de nuevo",
        "citas": "Lo que dicen las fuentes",
        "tu_pregunta": "Tu pregunta",
        "respuesta": "Respuesta",
    },
    "panorama": {
        "titulo": "Cómo se habló de El Niño en 2026",
        "intro": "Lo que publicaron cuatro medios y YouTube, frente a lo que dijo el ENFEN.",
        "hallazgos": "Lo principal",
        "partes": "Partes del estudio",
        "parte_como": "Cómo funciona",
        "parte_resultados": "Resultados",
        "parte_pruebas": "Pruebas",
        "sin_graficos": (
            "Los gráficos interactivos piden los archivos del equipo de recolección, que no están en esta laptop."
        ),
        "registrado_titulo": "Lo que encontró el estudio",
        "registrado_nota": "Cifras anotadas en la documentación del proyecto, con corte del 22 de noviembre.",
        "r_notas": "2.785",
        "r_notas_texto": "notas sobre El Niño de cuatro medios, de enero a noviembre",
        "r_sin": "74 %",
        "r_sin_texto": "no traen un dato que se pueda comparar con el ENFEN",
        "r_eventos": "14 de 20",
        "r_eventos_texto": "comunicados tuvieron después más notas (mediana +51 %). Es descriptivo",
        "r_barra": "De las notas con datos comparables",
        "r_verde": "Coinciden",
        "r_verde_n": "539",
        "r_amarillo": "Para revisar",
        "r_amarillo_n": "140",
        "r_rojo": "No coinciden",
        "r_rojo_n": "43",
        "r_barra_nota": "Las rojas pueden incluir errores de lectura: en una muestra revisada, las dos rojas lo eran.",
        "r_modelo": (
            "Un modelo ordena los videos por interacción (Spearman 0,43) y se equivoca 12,6 % menos que repetir "
            "el dato anterior."
        ),
        "como_titulo": "Cómo funciona",
        "col_llega": "Llega como",
        "col_captura": "Lo captura",
        "col_queda": "Queda en",
        "col_proceso": "Se procesa",
        "col_pantalla": "Se ve en",
        "col_cada": "Frecuencia",
        "fuentes": [
            {
                "nombre": "Senamhi, INDECI y USGS",
                "llega": "Avisos en HTML y zonas en GeoJSON",
                "captura": "radar.monitoreo.actualizar",
                "queda": "data/processed/monitoreo/",
                "proceso": "Nivel de cada distrito con los polígonos oficiales",
                "pantalla": "Mi zona",
                "cada": "Cada 30 minutos",
                "dato": "Ahora: {avisos} avisos, bajados el {fecha} a las {hora}",
            },
            {
                "nombre": "ENFEN",
                "llega": "Comunicados en PDF",
                "captura": "radar.oficial.corpus",
                "queda": "data/oficial/comunicados.csv y parrafos.csv",
                "proceso": "PyMuPDF separa párrafos y saca estado, magnitud y plazo",
                "pantalla": "Revisar y Preguntar",
                "cada": "A mano, con cada comunicado",
                "dato": "Último cargado: N.° {numero}, del {fecha}",
            },
            {
                "nombre": "Andina, RPP, Exitosa y El Tiempo",
                "llega": "Sitemaps, HTML y una API",
                "captura": "radar.noticias.historico",
                "queda": "data/processed/noticias/ (sin el cuerpo)",
                "proceso": "spaCy, TF-IDF, embeddings, tópicos, tono y comparación con el ENFEN",
                "pantalla": "Resultados",
                "cada": "A mano; corte del 20 de noviembre",
                "dato": "81.879 notas leídas y 2.785 sobre El Niño",
            },
            {
                "nombre": "YouTube",
                "llega": "API oficial (JSON)",
                "captura": "radar.youtube.descarga",
                "queda": "data/raw/youtube/, con seudónimos",
                "proceso": "Emociones y modelo de interacción",
                "pantalla": "Resultados",
                "cada": "A mano; se borra a los 30 días",
                "dato": "1.762 videos tras el filtro (corte del 22 de noviembre)",
            },
        ],
        "mensaje_titulo": "Qué pasa al revisar un mensaje",
        "mensaje_pasos": [
            ["1. Saca los datos", "Magnitud, estado y fechas del texto.", "nlp/afirmaciones.py"],
            ["2. Los compara", "Contra la historia de comunicados del ENFEN.", "nlp/discrepancia.py"],
            ["3. Si no hay datos", "Mide la cercanía de tema con embeddings MiniLM.", "nlp/semaforo.py"],
            ["4. Muestra la cita", "La frase oficial, copiada tal cual. Sin modelo de lenguaje.", "app/servicio.py"],
        ],
        "r_youtube": (
            "En YouTube, dentro de un mismo canal, los videos más alejados de lo oficial tienen algo más de "
            "interacción. Es una asociación, no una causa."
        ),
        "filtros": "Filtros",
        "desde": "Desde",
        "hasta": "Hasta",
        "region": "Macro-región",
        "todas": "Todas",
        "limpiar": "Quitar filtros",
        "sin_region": "No depende de la región: muestra todo el país.",
        "sin_filtros": "No depende de los filtros.",
        "descriptivo": "Descriptivo",
        "descriptivo_ayuda": "Este análisis no pasó su criterio de validación: describe lo que pasó, pero no prueba"
        " un efecto.",
        "como_leer": "Cómo leer",
        "ver_tabla": "Ver tabla",
        "ver_grafico": "Ver gráfico",
        "descargar": "Descargar CSV",
        "sin_datos": "No hay datos para estos filtros.",
        "sin_youtube": "Los datos de YouTube vencieron o todavía no están: se borran a los 30 días.",
        "a_titulo": "¿Cómo se habló de El Niño frente a lo oficial?",
        "a_leer": "Arriba, la magnitud que preveía el ENFEN en cada comunicado. Abajo, las notas por semana según"
        " sus datos coincidan, difieran o no traigan datos.",
        "a_oficial": "Magnitud prevista por el ENFEN",
        "a_notas": "Notas por semana",
        "b_titulo": "¿Qué magnitud decían las notas?",
        "b_leer": "La línea es la magnitud que preveía el ENFEN. Cada punto es una magnitud dicha en una nota.",
        "b_coincide": "Coincide con el ENFEN",
        "b_otros": "Difiere: dato anterior, no dicho, otra escala o distinto",
        "c_titulo": "¿Reacciona la cobertura a cada comunicado?",
        "c_eje": "Proporción de notas sobre El Niño, frente a la semana anterior (escala logarítmica)",
        "c_igual": "sin cambio",
        "d_hasta": "Los temas se calcularon con las notas hasta el {fecha}.",
        "f_eje_x": "Cercanía con lo que dice el ENFEN",
        "f_eje_y": "Interacción por vista (escala logarítmica)",
        "f_corte": "Datos de YouTube descargados el {fecha}; se borran a los 30 días.",
        "c_leer": "Cada punto compara la proporción de notas sobre El Niño en los 3 días después del comunicado con"
        " la semana anterior. A la derecha de la línea, subió.",
        "d_titulo": "¿De qué se habló?",
        "d_leer": "Notas por mes según su tema, con las cuatro categorías de interés de la app.",
        "e_titulo": "¿Quién cita a lo oficial?",
        "e_leer": "Proporción de las notas de cada medio que enlazan o mencionan a cada institución. Los medios van"
        " en orden alfabético.",
        "f_titulo": "YouTube: interacción y cercanía con lo oficial",
        "f_leer": "Cada punto es un video. A la derecha, habla más de lo mismo que el ENFEN; arriba, tuvo más"
        " interacción (me gusta y comentarios por vista).",
        "f_tasa": "Interacción mediana por tipo de canal",
        "f_tasa_ayuda": "Me gusta y comentarios por cada vista, con todos los videos.",
        "f_respuesta": "¿La interacción cambia con la cercanía?",
        "f_ic": "ρ parcial dentro del canal {rho} (IC 95 %: {inf} a {sup}), con {n} videos de canales con 3 o más.",
        "f_n": "{n} videos",
        "semana": "Semana",
        "mes": "Mes",
        "fecha": "Fecha",
        "magnitud": "Magnitud",
        "grupo": "Grupo",
        "notas": "Notas",
        "veces": "Cambio",
        "comunicado": "Comunicado",
        "medio": "Medio",
        "tipo": "Tipo de canal",
        "cercania": "Cercanía",
        "tasa": "Interacción",
        "estado": "Estado",
        "proporcion": "Proporción",
        "institucion": "Institución",
    },
    "metodologia": {
        "titulo": "Cómo lo hicimos",
        "intro": "Cada parte se validó con un criterio fijado antes de ver los resultados, sin etiquetar datos a mano.",
        "validacion": "Cómo lo validamos",
        "registrado_titulo": "Pruebas anotadas en la documentación",
        "registrado_nota": "Cada criterio se fijó antes de correr la prueba. Se muestran también los que no pasaron.",
        "col_parte": "Parte",
        "col_resultado": "Resultado",
        "col_pide": "Se pedía",
        "pruebas": [
            ["Agente: elige la herramienta correcta", "0,944", "0,90 o más", "si"],
            ["Agente: citas que existen en la fuente", "375 de 375", "Todas", "si"],
            ["TF-IDF para separar otros temas (AUC)", "0,80", "0,90 o más", "no"],
            ["Embeddings en la misma prueba (AUC)", "0,91", "0,90 o más", "si"],
            ["Tono de las notas, acuerdo entre métodos (kappa)", "0,12", "0,40 o más", "no"],
            ["Recomendador frente a mostrar lo más reciente", "+0,017", "+0,05 o más", "no"],
            ["Redes de YouTube: modularidad frente al azar", "0,241", "Más de 0,230", "si"],
            ["Redes de YouTube: grupos estables", "No lo son", "Estables", "no"],
        ],
        "pasa": "Pasa",
        "no_pasa": "No pasa",
        "pasan": "{pasan} de {total} criterios",
        "ver_criterios": "Ver criterios",
        "criterio": "Criterio",
        "valor": "Valor",
        "umbral": "Umbral",
        "uso": "Uso de esta app",
        "uso_ayuda": "Registro anónimo: sin texto, IP, cookies ni identificadores.",
        "sesion": "sesión",
        "sesiones": "sesiones",
        "embudo": "Embudo",
        "segundos": "Segundos promedio por pantalla",
        "limitaciones": "Limitaciones",
        "sin_uso": "Todavía no hay uso registrado.",
    },
}

# Las pantallas del ciudadano: U2 y U6 se miden también sobre sus textos
PANTALLAS_DEL_CIUDADANO = ("comun", "glosario", "verificar", "mapa", "zona", "proposito", "preguntar")
# Las ayudas que se leen como frase (U3); las etiquetas cortas no tienen sentido para INFLESZ
AYUDAS = (("verificar", "elige_zona_ayuda"), ("verificar", "cuadro_ayuda"), ("verificar", "oficial_ayuda"),
          ("verificar", "sin_que_hacer"), ("verificar", "copiado"), ("preguntar", "entendido_ayuda"),
          ("comun", "sin_conexion"), ("comun", "arrancando"), ("verificar", "mensaje_ayuda"),
          ("glosario", "enfen"), ("glosario", "senamhi"), ("glosario", "nino"), ("glosario", "magnitud"),
          ("glosario", "estados"), ("mapa", "ayuda"), ("mapa", "pie"), ("mapa", "fuentes_nivel"),
          ("mapa", "sin_datos"), ("mapa", "enlace_hoy_ayuda"), ("zona", "guia_intro"), ("zona", "guia_cifras"),
          ("zona", "guia_uso"), ("zona", "guia_limite"), ("zona", "sin_consejos"), ("proposito", "verificar_para"),
          ("proposito", "preguntar_para"), ("proposito", "estudio_para"))  # fmt: skip


def textos_de_la_interfaz():
    return [t for p in PANTALLAS_DEL_CIUDADANO for t in INTERFAZ[p].values()]


def para_la_interfaz():
    """Lo que importa web/: la interfaz y las listas que muestra tal cual."""
    return {**INTERFAZ, "macroregiones": MACROREGIONES, "intereses": INTERESES, "cercania": CERCANIA,
            "estados": ESTADO, "magnitudes": list(MAGNITUDES)}  # fmt: skip


def generar():
    import json

    from radar import config
    from radar.comun.archivos import escribir_atomico

    destino = config.DIR_WEB / "src" / "generado" / "textos.json"
    texto = json.dumps(para_la_interfaz(), ensure_ascii=False, indent=1) + "\n"
    escribir_atomico(destino, texto.encode("utf-8"))
    return destino


if __name__ == "__main__":
    print(f"Textos de la interfaz en {generar()}")
