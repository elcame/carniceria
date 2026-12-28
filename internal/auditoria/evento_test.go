package auditoria

import (
	"testing"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

func TestCamposCambiadosSinCambios(t *testing.T) {
	antes := map[string]any{
		"nombre":      "Costilla",
		"precioVenta": decimal.RequireFromString("18000.00"),
		"activo":      true,
	}
	despues := map[string]any{
		"nombre":      "Costilla",
		"precioVenta": decimal.RequireFromString("18000"),
		"activo":      true,
	}

	ant, nvo, hay := CamposCambiados(antes, despues)
	if hay {
		t.Fatalf("se esperaba sin cambios, pero devolvió ant=%v nvo=%v", ant, nvo)
	}
	if ant != nil || nvo != nil {
		t.Fatalf("se esperaban mapas nil cuando no hay cambios")
	}
}

func TestCamposCambiadosSoloClavesDistintas(t *testing.T) {
	idA := uuid.New()
	idB := uuid.New()
	antes := map[string]any{
		"nombre":      "Costilla",
		"categoria":   "res",
		"precioVenta": decimal.RequireFromString("18000"),
		"activo":      true,
		"sucursalId":  &idA,
	}
	despues := map[string]any{
		"nombre":      "Costilla",
		"categoria":   "res",
		"precioVenta": decimal.RequireFromString("21000"),
		"activo":      false,
		"sucursalId":  &idB,
	}

	ant, nvo, hay := CamposCambiados(antes, despues)
	if !hay {
		t.Fatalf("se esperaban cambios")
	}
	if len(ant) != 3 || len(nvo) != 3 {
		t.Fatalf("se esperaban exactamente 3 claves cambiadas, ant=%v nvo=%v", ant, nvo)
	}
	if ant["precioVenta"] != "18000" || nvo["precioVenta"] != "21000" {
		t.Fatalf("precioVenta incorrecto: ant=%v nvo=%v", ant["precioVenta"], nvo["precioVenta"])
	}
	if ant["activo"] != true || nvo["activo"] != false {
		t.Fatalf("activo incorrecto: ant=%v nvo=%v", ant["activo"], nvo["activo"])
	}
	if ant["sucursalId"] != idA.String() || nvo["sucursalId"] != idB.String() {
		t.Fatalf("sucursalId incorrecto: ant=%v nvo=%v", ant["sucursalId"], nvo["sucursalId"])
	}
	if _, existe := nvo["nombre"]; existe {
		t.Fatalf("nombre no cambió y no debía incluirse")
	}
}

func TestCamposCambiadosPunteroNilVsValor(t *testing.T) {
	var sinID *uuid.UUID
	conID := uuid.New()

	ant, nvo, hay := CamposCambiados(
		map[string]any{"sucursal": sinID},
		map[string]any{"sucursal": &conID},
	)
	if !hay {
		t.Fatalf("se esperaba cambio de nil a UUID")
	}
	if ant["sucursal"] != nil || nvo["sucursal"] != conID.String() {
		t.Fatalf("resultado inesperado: ant=%v nvo=%v", ant, nvo)
	}
}

func TestFormatearPesosYCantidad(t *testing.T) {
	if got := FormatearPesos(decimal.RequireFromString("18000")); got != "$18.000" {
		t.Fatalf("FormatearPesos(18000) = %q, esperaba $18.000", got)
	}
	if got := FormatearPesos(decimal.RequireFromString("1250000")); got != "$1.250.000" {
		t.Fatalf("FormatearPesos(1250000) = %q, esperaba $1.250.000", got)
	}
	if got := FormatearCantidad(decimal.RequireFromString("12.000")); got != "12" {
		t.Fatalf("FormatearCantidad(12.000) = %q, esperaba 12", got)
	}
	if got := FormatearCantidad(decimal.RequireFromString("2.500")); got != "2.5" {
		t.Fatalf("FormatearCantidad(2.500) = %q, esperaba 2.5", got)
	}
}
