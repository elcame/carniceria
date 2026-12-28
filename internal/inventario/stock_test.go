package inventario

import (
	"testing"

	"github.com/shopspring/decimal"
)

func TestNuevoStockSumaCantidadYPromediaCosto(t *testing.T) {
	cant, costo := nuevoStock(
		decimal.RequireFromString("10"),
		decimal.RequireFromString("10000"),
		decimal.RequireFromString("10"),
		decimal.RequireFromString("12000"),
	)
	if !cant.Equal(decimal.RequireFromString("20")) {
		t.Fatalf("cantidad = %s", cant)
	}
	if !costo.Equal(decimal.RequireFromString("11000")) {
		t.Fatalf("costo = %s", costo)
	}
}
