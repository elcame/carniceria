package compras

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

func TestTotalDeVariasLineas(t *testing.T) {
	total, err := totalCompra([]Linea{
		{Cantidad: decimal.RequireFromString("2"), CostoUnitario: decimal.RequireFromString("10000")},
		{Cantidad: decimal.RequireFromString("1.5"), CostoUnitario: decimal.RequireFromString("8000")},
	})
	if err != nil {
		t.Fatalf("no debía fallar: %v", err)
	}
	if !total.Equal(decimal.RequireFromString("32000")) {
		t.Fatalf("total = %s", total)
	}
}

func TestCompraSinLineasSeRechaza(t *testing.T) {
	if _, err := totalCompra(nil); err == nil {
		t.Fatal("una compra sin productos debía rechazarse")
	}
}

func TestContadoExigePagoCompleto(t *testing.T) {
	total := decimal.RequireFromString("50000")
	if _, err := saldoInicial("contado", total, decimal.RequireFromString("20000")); err == nil {
		t.Fatal("el contado debía exigir el pago completo")
	}
	saldo, err := saldoInicial("contado", total, total)
	if err != nil {
		t.Fatalf("contado completo no debía fallar: %v", err)
	}
	if !saldo.IsZero() {
		t.Fatalf("saldo = %s", saldo)
	}
}

func TestCreditoDejaSaldo(t *testing.T) {
	total := decimal.RequireFromString("50000")
	saldo, err := saldoInicial("credito", total, decimal.RequireFromString("10000"))
	if err != nil {
		t.Fatalf("crédito no debía fallar: %v", err)
	}
	if !saldo.Equal(decimal.RequireFromString("40000")) {
		t.Fatalf("saldo = %s", saldo)
	}
}

func TestCreditoSinAbonoDejaTodoPorPagar(t *testing.T) {
	total := decimal.RequireFromString("50000")
	saldo, err := saldoInicial("credito", total, decimal.Zero)
	if err != nil {
		t.Fatalf("crédito sin abono no debía fallar: %v", err)
	}
	if !saldo.Equal(total) {
		t.Fatalf("saldo = %s", saldo)
	}
}

func TestAbonoFifoPagaLaMasAntigua(t *testing.T) {
	vieja := uuid.MustParse("11111111-1111-1111-1111-111111111111")
	nueva := uuid.MustParse("22222222-2222-2222-2222-222222222222")
	aplicados, err := repartirFifo([]Pendiente{
		{ID: nueva, Saldo: decimal.RequireFromString("30000"), CreadaEn: time.Date(2026, 12, 2, 0, 0, 0, 0, time.UTC)},
		{ID: vieja, Saldo: decimal.RequireFromString("20000"), CreadaEn: time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)},
	}, decimal.RequireFromString("25000"), nil)
	if err != nil {
		t.Fatalf("no debía fallar: %v", err)
	}
	if len(aplicados) != 2 {
		t.Fatalf("aplicados = %d", len(aplicados))
	}
	if aplicados[0].CompraID != vieja || !aplicados[0].Monto.Equal(decimal.RequireFromString("20000")) {
		t.Fatalf("primer tramo = %+v", aplicados[0])
	}
	if aplicados[1].CompraID != nueva || !aplicados[1].Monto.Equal(decimal.RequireFromString("5000")) {
		t.Fatalf("segundo tramo = %+v", aplicados[1])
	}
}

func TestAbonoMayorAlSaldoSeRechaza(t *testing.T) {
	_, err := repartirFifo([]Pendiente{
		{ID: uuid.New(), Saldo: decimal.RequireFromString("10000"), CreadaEn: time.Now()},
	}, decimal.RequireFromString("10001"), nil)
	if err == nil {
		t.Fatal("un abono mayor al saldo debía rechazarse")
	}
}

func TestEstadoSegunSaldo(t *testing.T) {
	if estadoCompra(decimal.Zero) != "Pagada" {
		t.Fatal("saldo cero debía quedar Pagada")
	}
	if estadoCompra(decimal.RequireFromString("1")) != "Por pagar" {
		t.Fatal("saldo pendiente debía quedar Por pagar")
	}
}
