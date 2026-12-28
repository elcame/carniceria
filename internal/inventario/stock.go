package inventario

import "github.com/shopspring/decimal"

func nuevoStock(cantActual, costoActual, cantidad, costoUnitario decimal.Decimal) (decimal.Decimal, decimal.Decimal) {
	nuevaCant := cantActual.Add(cantidad)
	if nuevaCant.IsZero() {
		return nuevaCant, decimal.Zero
	}
	total := cantActual.Mul(costoActual).Add(cantidad.Mul(costoUnitario))
	return nuevaCant, total.Div(nuevaCant).Round(4)
}
