"""El resumen del estudio: se calcula desde los archivos y, si faltan, dice con qué comando generarlos."""

from radar import config
from radar.app import metodologia, resumen


def test_sin_archivos_cada_cifra_dice_como_generarse(monkeypatch, tmp_path):
    for nombre in ("DIR_OFICIAL", "DIR_NOTICIAS", "DIR_NLP", "DIR_ANALITICA", "DIR_YOUTUBE", "DIR_MODELOS", "DIR_APP"):
        monkeypatch.setattr(config, nombre, tmp_path / nombre)
    assert resumen.leer() == {"generado": "", "cifras": [], "reparto": None}
    datos = resumen.calcular()
    assert datos["reparto"] is None and all(c["valor"] is None and c["comando"] for c in datos["cifras"])
    assert resumen.main() == 0 and resumen.leer()["cifras"][0]["id"] == "comunicados"


def test_calcula_desde_los_archivos(monkeypatch, tmp_path):
    for nombre in ("DIR_OFICIAL", "DIR_NOTICIAS", "DIR_NLP", "DIR_ANALITICA", "DIR_YOUTUBE", "DIR_MODELOS"):
        (tmp_path / nombre).mkdir()
        monkeypatch.setattr(config, nombre, tmp_path / nombre)
    (tmp_path / "DIR_NOTICIAS" / "notas.csv").write_text(
        "sobre_nino,fecha_publicacion\n1,2026-02-01T10:00\n0,2026-03-01\n1,2026-04-01\n", encoding="utf-8"
    )
    (tmp_path / "DIR_NLP" / "discrepancia-todas-notas.csv").write_text(
        "color,error\nverde,\nsin_afirmaciones,\nrojo,\nsin_afirmaciones,\n,sin texto\n", encoding="utf-8"
    )
    (tmp_path / "DIR_ANALITICA" / "eventos-por-comunicado.csv").write_text(
        "proporcion_nino\n0.4\n-0.1\n0.5\n", encoding="utf-8"
    )
    datos = resumen.calcular()
    valores = {c["id"]: c["valor"] for c in datos["cifras"]}
    assert (valores["leidas"], valores["nino"], valores["sin_dato"], valores["reaccion"]) == (
        "3",
        "2",
        "50 %",
        "2 de 3",
    )
    assert datos["reparto"] == {"verde": 1, "amarillo": 0, "rojo": 1}


def test_cada_tarjeta_sin_resultados_tiene_su_comando():
    faltan = metodologia.faltan([{"titulo": "Agente"}])
    assert len(faltan) == len(metodologia.TARJETAS) - 1
    assert all(f["comando"].startswith("python -m radar.") for f in faltan)
