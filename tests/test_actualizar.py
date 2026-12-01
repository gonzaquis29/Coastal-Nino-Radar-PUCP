"""La actualización completa: orden, registro y que un paso caído no borre ni detenga al resto."""

import datetime as dt

from radar import actualizar, config
from radar.app import actualizador


def preparar(monkeypatch, tmp_path, **pasos):
    monkeypatch.setattr(config, "ARCHIVO_ACTUALIZACION", tmp_path / "actualizacion.json")
    monkeypatch.setattr(actualizar, "PASOS", tuple((k, k, f) for k, f in pasos.items()))


def test_deja_el_registro_de_cada_paso(monkeypatch, tmp_path):
    preparar(
        monkeypatch, tmp_path, a=lambda: ("ok", "listo", {}), b=lambda: ("sin_cambios", "nada nuevo", {"numero": 7})
    )
    pasos = actualizar.actualizar()
    assert [(k, p["estado"]) for k, p in pasos.items()] == [("a", "ok"), ("b", "sin_cambios")]
    assert pasos["b"]["numero"] == 7 and pasos["a"]["ok"] and pasos["a"]["detalle"] == "listo"


def test_un_paso_que_falla_no_detiene_a_los_demas_y_conserva_su_ultimo_exito(monkeypatch, tmp_path):
    estado = {"a": ("ok", "listo", {})}

    def a():
        return estado["a"]

    def b():
        raise RuntimeError("sin internet")

    preparar(monkeypatch, tmp_path, a=a, b=b, c=lambda: ("ok", "al día", {}))
    primera = actualizar.actualizar()
    assert primera["b"]["estado"] == "error" and "sin internet" in primera["b"]["detalle"] and primera["b"]["ok"] == ""
    assert primera["c"]["estado"] == "ok"
    estado["a"] = ("fallas", "una fuente cayó", {})
    segunda = actualizar.actualizar()
    assert segunda["a"]["estado"] == "fallas" and segunda["a"]["ok"] == primera["a"]["ok"] != ""


def test_solo_un_paso_deja_el_registro_de_los_otros(monkeypatch, tmp_path):
    preparar(monkeypatch, tmp_path, a=lambda: ("ok", "uno", {}), b=lambda: ("ok", "dos", {}))
    actualizar.actualizar()
    preparar(monkeypatch, tmp_path, a=lambda: ("ok", "uno otra vez", {}), b=lambda: ("ok", "dos otra vez", {}))
    pasos = actualizar.actualizar("b")
    assert pasos["a"]["detalle"] == "uno" and pasos["b"]["detalle"] == "dos otra vez"


def test_el_enfen_no_descarga_si_no_hay_comunicado_nuevo(monkeypatch):
    llamadas = []
    monkeypatch.setattr(actualizar, "comunicados_nuevos", lambda: [])
    monkeypatch.setattr(actualizar, "_correr", lambda args: llamadas.append(args) or (0, ""))
    monkeypatch.setattr(actualizar, "_ultimo_numero", lambda: 21)
    assert actualizar.paso_enfen() == ("sin_cambios", "no hay comunicados nuevos", {"numero": 21})
    assert llamadas == []


def test_el_enfen_avisa_del_comunicado_nuevo(monkeypatch):
    numeros = iter([21, 22])
    monkeypatch.setattr(actualizar, "comunicados_nuevos", lambda: ["comunicado-oficial-enfen-n-22-2026"])
    monkeypatch.setattr(actualizar, "_correr", lambda args: (0, "") if args[-2:] == ["--solo", "enfen"] else (9, ""))
    monkeypatch.setattr(actualizar, "_ultimo_numero", lambda: next(numeros))
    assert actualizar.paso_enfen() == ("ok", "comunicado nuevo: N.° 22", {"numero": 22})


def test_los_comandos_ocupados_o_caidos_se_declaran_sin_borrar_nada(monkeypatch):
    assert actualizar._resultado(2, "", "")[0] == "ocupado"
    assert actualizar._resultado(1, "x\nfalló la fuente", "")[:2] == ("fallas", "falló la fuente")
    assert actualizar._resultado(7, "", "")[0] == "error"


def test_la_app_corre_la_completa_al_abrir_y_pasadas_las_horas():
    ahora = dt.datetime(2026, 12, 1, 13, 0, tzinfo=config.LIMA)
    assert actualizador.completa_vencida(None, ahora) and actualizador.completa_vencida({}, ahora)
    assert not actualizador.completa_vencida({"fin": "2026-12-01T09:00:00"}, ahora, 6)
    assert actualizador.completa_vencida({"fin": "2026-12-01T07:00:00"}, ahora, 6)
