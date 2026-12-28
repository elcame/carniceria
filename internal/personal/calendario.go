package personal

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/shopspring/decimal"
)

var (
	errPeriodoYaPagado   = errors.New("ese periodo ya está pagado")
	errPeriodoNoCoincide = errors.New("el periodo no coincide con el próximo pago pendiente")
)

func montoSugerido(ganancia decimal.Decimal, frecuencia string) decimal.Decimal {
	if frecuencia == "quincenal" {
		return ganancia.Div(decimal.NewFromInt(2)).Round(0)
	}
	return ganancia
}

func proximoPagoDesde(hoy time.Time, diaPago int, frecuencia string, periodosPagados []time.Time) (proxima time.Time, etiqueta string) {
	hoy = truncDia(hoy)
	pagados := indicePeriodos(periodosPagados)
	candidatos := fechasPagoEnRango(hoy.AddDate(0, -1, 0), hoy.AddDate(0, 3, 0), diaPago, frecuencia)
	for _, f := range candidatos {
		f = truncDia(f)
		if _, cubierto := pagados[claveDia(f)]; cubierto {
			continue
		}
		if !f.Before(hoy) {
			return f, etiquetaPeriodo(f, frecuencia, diaPago)
		}
	}
	f := fechaEnMes(hoy.Year(), int(hoy.Month()), diaPago)
	if f.Before(hoy) {
		f = fechaEnMes(hoy.Year(), int(hoy.Month())+1, diaPago)
	}
	for i := 0; i < 6; i++ {
		if _, cubierto := pagados[claveDia(f)]; !cubierto && !f.Before(hoy) {
			return f, etiquetaPeriodo(f, frecuencia, diaPago)
		}
		f = fechaEnMes(f.Year(), int(f.Month())+1, diaPago)
	}
	return f, etiquetaPeriodo(f, frecuencia, diaPago)
}

func periodoYaPagado(periodos []time.Time, fecha time.Time) bool {
	_, ok := indicePeriodos(periodos)[claveDia(fecha)]
	return ok
}

func validarPeriodoAPagar(pedido string, proxima time.Time, pagados []time.Time) (time.Time, error) {
	pedido = strings.TrimSpace(pedido)
	if pedido == "" {
		return time.Time{}, errors.New("indique el periodo a pagar")
	}
	if len(pedido) < 10 {
		return time.Time{}, errors.New("periodo inválido")
	}
	f, err := time.ParseInLocation("2006-01-02", pedido[:10], time.Local)
	if err != nil {
		return time.Time{}, errors.New("periodo inválido")
	}
	if periodoYaPagado(pagados, f) {
		return time.Time{}, errPeriodoYaPagado
	}
	if claveDia(f) != claveDia(proxima) {
		return time.Time{}, errPeriodoNoCoincide
	}
	return truncDia(f), nil
}

func indicePeriodos(periodos []time.Time) map[string]struct{} {
	out := make(map[string]struct{}, len(periodos))
	for _, p := range periodos {
		out[claveDia(p)] = struct{}{}
	}
	return out
}

func claveDia(t time.Time) string {
	y, m, d := t.Date()
	return fmt.Sprintf("%04d-%02d-%02d", y, int(m), d)
}

func diasEntre(hoy, destino time.Time) int {
	hoy = truncDia(hoy)
	destino = truncDia(destino)
	return int(destino.Sub(hoy).Hours() / 24)
}

func truncDia(t time.Time) time.Time {
	y, m, d := t.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.Local)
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
// ya tienen un pago de ese periodo (mensual: 1 fecha; quincenal: ambas).
func mesPagado(hoy time.Time, diaPago int, frecuencia string, periodosPagados []time.Time) bool {
	if len(periodosPagados) == 0 {
		return false
	}
	pagados := indicePeriodos(periodosPagados)
	hoy = truncDia(hoy)
	inicio := time.Date(hoy.Year(), hoy.Month(), 1, 0, 0, 0, 0, time.Local)
	fin := time.Date(hoy.Year(), hoy.Month()+1, 0, 0, 0, 0, 0, time.Local)
	fechas := fechasPagoEnRango(inicio, fin, diaPago, frecuencia)
	if len(fechas) == 0 {
		return false
	}
	for _, f := range fechas {
		if _, ok := pagados[claveDia(f)]; !ok {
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
