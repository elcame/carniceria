package personal

import (
	"errors"
	"testing"
	"time"
)

// pgx entrega un DATE de Postgres como medianoche UTC.
func fechaComoPostgres(y int, m time.Month, d int) time.Time {
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

func TestProximoPagoAvanzaCuandoElPeriodoYaSePago(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	hoy := time.Date(2026, 12, 15, 20, 31, 0, 0, cot)
	pagados := []time.Time{fechaComoPostgres(2026, 12, 15)}

	prox, _ := proximoPagoDesde(hoy, 15, "quincenal", pagados)
	if got := prox.Format("2006-01-02"); got != "2026-12-30" {
		t.Fatalf("próximo pago = %s, se esperaba 2026-12-30", got)
	}
}

func TestProximoPagoSigueHoySiNoHayPagos(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	hoy := time.Date(2026, 12, 15, 20, 31, 0, 0, cot)

	prox, _ := proximoPagoDesde(hoy, 15, "quincenal", nil)
	if got := prox.Format("2006-01-02"); got != "2026-12-15" {
		t.Fatalf("próximo pago = %s, se esperaba 2026-12-15", got)
	}
}

func TestMesNoQuedaPagadoConUnaSolaQuincena(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	hoy := time.Date(2026, 12, 15, 20, 31, 0, 0, cot)

	if mesPagado(hoy, 15, "quincenal", []time.Time{fechaComoPostgres(2026, 12, 15)}) {
		t.Fatal("una quincena no cubre el mes")
	}
	if !mesPagado(hoy, 15, "quincenal", []time.Time{
		fechaComoPostgres(2026, 12, 15),
		fechaComoPostgres(2026, 12, 30),
	}) {
		t.Fatal("las dos quincenas cubren el mes")
	}
}

func TestPeriodoYaPagadoComparaDiaCalendario(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	pedido := time.Date(2026, 12, 15, 0, 0, 0, 0, cot)
	if !periodoYaPagado([]time.Time{fechaComoPostgres(2026, 12, 15)}, pedido) {
		t.Fatal("el 15 UTC y el 15 local son el mismo periodo")
	}
	otro := time.Date(2026, 12, 30, 0, 0, 0, 0, cot)
	if periodoYaPagado([]time.Time{fechaComoPostgres(2026, 12, 15)}, otro) {
		t.Fatal("el 30 no está pagado")
	}
}

func TestValidarPeriodoRechazaRepetirElMismo(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	proxima := time.Date(2026, 12, 30, 0, 0, 0, 0, cot)
	pagados := []time.Time{fechaComoPostgres(2026, 12, 15)}

	_, err := validarPeriodoAPagar("2026-12-15", proxima, pagados)
	if !errors.Is(err, errPeriodoYaPagado) {
		t.Fatalf("se esperaba periodo ya pagado, obtuvo %v", err)
	}
}

func TestValidarPeriodoNoCobraOtroDistinto(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	proxima := time.Date(2026, 12, 15, 0, 0, 0, 0, cot)

	_, err := validarPeriodoAPagar("2026-12-30", proxima, nil)
	if !errors.Is(err, errPeriodoNoCoincide) {
		t.Fatalf("se esperaba periodo distinto, obtuvo %v", err)
	}
}

func TestQuitarElUnicoPagoDevuelveEsePeriodo(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	hoy := time.Date(2026, 12, 16, 21, 0, 0, 0, cot)
	soloPrimera := []time.Time{fechaComoPostgres(2026, 12, 15)}

	prox, etiqueta := proximoPagoDesde(hoy, 15, "quincenal", soloPrimera)
	if got := prox.Format("2006-01-02"); got != "2026-12-30" {
		t.Fatalf("próximo pago = %s, se esperaba 2026-12-30", got)
	}
	if etiqueta != "2ª quincena Dic 2026" {
		t.Fatalf("etiqueta = %s", etiqueta)
	}
}

func TestValidarPeriodoExigeLaFecha(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	proxima := time.Date(2026, 12, 30, 0, 0, 0, 0, cot)
	_, err := validarPeriodoAPagar("", proxima, nil)
	if err == nil {
		t.Fatal("sin periodo no debe registrar el siguiente")
	}
}

func TestValidarPeriodoAceptaElPendiente(t *testing.T) {
	cot := time.FixedZone("COT", -5*3600)
	proxima := time.Date(2026, 12, 15, 0, 0, 0, 0, cot)

	got, err := validarPeriodoAPagar("2026-12-15", proxima, nil)
	if err != nil {
		t.Fatal(err)
	}
	if got.Format("2006-01-02") != "2026-12-15" {
		t.Fatalf("periodo = %s", got.Format("2006-01-02"))
	}
}
