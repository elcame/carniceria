package personal

import (
	"time"

	"github.com/shopspring/decimal"
)

func montoSugerido(ganancia decimal.Decimal, frecuencia string) decimal.Decimal {
	if frecuencia == "quincenal" {
		return ganancia.Div(decimal.NewFromInt(2)).Round(0)
	}
	return ganancia
}

func proximoPagoDesde(hoy time.Time, diaPago int, frecuencia string, ultimoPago *time.Time) (proxima time.Time, etiqueta string) {
	hoy = truncDia(hoy)
	candidatos := fechasPagoEnRango(hoy.AddDate(0, -1, 0), hoy.AddDate(0, 3, 0), diaPago, frecuencia)
	for _, f := range candidatos {
		if ultimoPago != nil && !f.After(truncDia(*ultimoPago)) {
			continue
		}
		if !f.Before(hoy) {
			return f, etiquetaPeriodo(f, frecuencia, diaPago)
		}
	}
	// Si todas están en el pasado respecto a último pago, tomar la siguiente futura
	for _, f := range candidatos {
		if f.After(hoy) || f.Equal(hoy) {
			return f, etiquetaPeriodo(f, frecuencia, diaPago)
		}
	}
	f := fechaEnMes(hoy.Year(), int(hoy.Month()), diaPago)
	if f.Before(hoy) {
		f = fechaEnMes(hoy.Year(), int(hoy.Month())+1, diaPago)
	}
	return f, etiquetaPeriodo(f, frecuencia, diaPago)
}

func diasEntre(hoy, destino time.Time) int {
	hoy = truncDia(hoy)
	destino = truncDia(destino)
	return int(destino.Sub(hoy).Hours() / 24)
}

func truncDia(t time.Time) time.Time {
	y, m, d := t.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, t.Location())
}

func fechaEnMes(anio, mes, dia int) time.Time {
	for mes > 12 {
		mes -= 12
		anio++
	}
	for mes < 1 {
		mes += 12
		anio--
	}
	ultimo := time.Date(anio, time.Month(mes)+1, 0, 0, 0, 0, 0, time.Local).Day()
	if dia > ultimo {
		dia = ultimo
	}
	return time.Date(anio, time.Month(mes), dia, 0, 0, 0, 0, time.Local)
}

func fechasPagoEnRango(desde, hasta time.Time, diaPago int, frecuencia string) []time.Time {
	var out []time.Time
	cur := time.Date(desde.Year(), desde.Month(), 1, 0, 0, 0, 0, desde.Location())
	fin := time.Date(hasta.Year(), hasta.Month(), 1, 0, 0, 0, 0, hasta.Location()).AddDate(0, 1, 0)
	for !cur.After(fin) {
		f1 := fechaEnMes(cur.Year(), int(cur.Month()), diaPago)
		if !f1.Before(desde) && !f1.After(hasta) {
			out = append(out, f1)
		}
		if frecuencia == "quincenal" {
			dia2 := diaPago + 15
			if dia2 > 31 {
				dia2 = 31
			}
			f2 := fechaEnMes(cur.Year(), int(cur.Month()), dia2)
			if !f2.Before(desde) && !f2.After(hasta) && !f2.Equal(f1) {
				out = append(out, f2)
			}
		}
		cur = cur.AddDate(0, 1, 0)
	}
	return out
}

// mesPagado es true cuando todas las fechas de pago del mes calendario actual
// ya quedaron cubiertas por el último pago (mensual: 1 fecha; quincenal: ambas).
func mesPagado(hoy time.Time, diaPago int, frecuencia string, ultimo *time.Time) bool {
	if ultimo == nil {
		return false
	}
	u := truncDia(*ultimo)
	inicio := time.Date(hoy.Year(), hoy.Month(), 1, 0, 0, 0, 0, hoy.Location())
	fin := time.Date(hoy.Year(), hoy.Month()+1, 0, 0, 0, 0, 0, hoy.Location())
	fechas := fechasPagoEnRango(inicio, fin, diaPago, frecuencia)
	if len(fechas) == 0 {
		return false
	}
	for _, f := range fechas {
		if f.After(u) {
			return false
		}
	}
	return true
}

func etiquetaPeriodo(f time.Time, frecuencia string, diaPago int) string {
	meses := []string{"Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"}
	mes := meses[int(f.Month())-1]
	if frecuencia != "quincenal" {
		return mes + " " + f.Format("2006")
	}
	if f.Day() <= diaPago+7 {
		return "1ª quincena " + mes + " " + f.Format("2006")
	}
	return "2ª quincena " + mes + " " + f.Format("2006")
}
