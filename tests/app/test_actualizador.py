import datetime as dt

from radar import config
from radar.app import actualizador


def test_vencido_pasados_los_minutos_o_sin_datos():
    ahora = dt.datetime(2026, 12, 1, 13, 0, tzinfo=config.LIMA)
    assert actualizador.vencido(None, ahora) and actualizador.vencido({}, ahora)
    assert not actualizador.vencido({"actualizado": "2026-12-01T12:45:00"}, ahora, 30)
    assert actualizador.vencido({"actualizado": "2026-12-01T12:30:00"}, ahora, 30)
