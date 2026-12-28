package compras

import (
	"errors"
	"sort"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

type Linea struct {
	ProductoID    uuid.UUID
	Cantidad      decimal.Decimal
	CostoUnitario decimal.Decimal
}

type Pendiente struct {
	ID       uuid.UUID
	Saldo    decimal.Decimal
	CreadaEn time.Time
}

type Aplicado struct {
	CompraID uuid.UUID
	Monto    decimal.Decimal
}

func totalCompra(lineas []Linea) (decimal.Decimal, error) {
	if len(lineas) == 0 {
		return decimal.Zero, errors.New("agregue al menos un producto")
	}
	total := decimal.Zero
	for _, linea := range lineas {
		if linea.Cantidad.LessThanOrEqual(decimal.Zero) || linea.CostoUnitario.IsNegative() {
			return decimal.Zero, errors.New("cantidad y costo inválidos")
		}
		total = total.Add(linea.Cantidad.Mul(linea.CostoUnitario))
	}
	if total.LessThanOrEqual(decimal.Zero) {
		return decimal.Zero, errors.New("el total de la compra debe ser mayor a 0")
	}
	return total, nil
}

func saldoInicial(forma string, total, abono decimal.Decimal) (decimal.Decimal, error) {
	if abono.IsNegative() {
		return decimal.Zero, errors.New("el abono no puede ser negativo")
	}
	if abono.GreaterThan(total) {
		return decimal.Zero, errors.New("el abono supera el total")
	}
	switch forma {
	case "contado":
		if !abono.Equal(total) {
			return decimal.Zero, errors.New("el contado exige pagar el total")
		}
		return decimal.Zero, nil
	case "credito":
		return total.Sub(abono), nil
	default:
		return decimal.Zero, errors.New("forma de pago inválida")
	}
}

func estadoCompra(saldo decimal.Decimal) string {
	if saldo.LessThanOrEqual(decimal.Zero) {
		return "Pagada"
	}
	return "Por pagar"
}

func repartirFifo(pendientes []Pendiente, monto decimal.Decimal, solo *uuid.UUID) ([]Aplicado, error) {
	if monto.LessThanOrEqual(decimal.Zero) {
		return nil, errors.New("el abono debe ser mayor a 0")
	}
	orden := append([]Pendiente(nil), pendientes...)
	sort.Slice(orden, func(i, j int) bool {
		if !orden[i].CreadaEn.Equal(orden[j].CreadaEn) {
			return orden[i].CreadaEn.Before(orden[j].CreadaEn)
		}
		return orden[i].ID.String() < orden[j].ID.String()
	})
	var cuentas []Pendiente
	disponible := decimal.Zero
	for _, p := range orden {
		if solo != nil && p.ID != *solo {
			continue
		}
		if p.Saldo.LessThanOrEqual(decimal.Zero) {
			continue
		}
		cuentas = append(cuentas, p)
		disponible = disponible.Add(p.Saldo)
	}
	if solo != nil && len(cuentas) == 0 {
		return nil, errors.New("esa compra no tiene saldo")
	}
	if monto.GreaterThan(disponible) {
		return nil, errors.New("el abono supera lo que se le debe al proveedor")
	}
	resta := monto
	var out []Aplicado
	for _, p := range cuentas {
		if resta.LessThanOrEqual(decimal.Zero) {
			break
		}
		toma := resta
		if toma.GreaterThan(p.Saldo) {
			toma = p.Saldo
		}
		out = append(out, Aplicado{CompraID: p.ID, Monto: toma})
		resta = resta.Sub(toma)
	}
	return out, nil
}
