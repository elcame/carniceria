package ventas

import (
	"testing"

	"github.com/shopspring/decimal"
)

func TestMedioValido(t *testing.T) {
	for _, m := range []string{"efectivo", "nequi", "transferencia"} {
		if !medioValido(m) {
			t.Fatalf("%s debería ser válido", m)
		}
	}
	if medioValido("tarjeta") {
		t.Fatal("tarjeta no es válido")
	}
}

func TestSumarMontosRechazaInvalido(t *testing.T) {
	_, err := sumarMontos([]PagoReq{{Medio: "efectivo", Monto: decimal.Zero}})
	if err == nil {
		t.Fatal("esperado error monto <= 0")
	}
	_, err = sumarMontos([]PagoReq{{Medio: "x", Monto: decimal.NewFromInt(1)}})
	if err == nil {
		t.Fatal("esperado error medio")
	}
}

func TestExcedeSaldo(t *testing.T) {
	saldo := decimal.NewFromInt(10000)
	if excedeSaldo(decimal.NewFromInt(10000), saldo) {
		t.Fatal("igual al saldo no excede")
	}
	if !excedeSaldo(decimal.NewFromInt(10001), saldo) {
		t.Fatal("debe exceder")
	}
}
