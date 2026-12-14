package inventario

import (
	"fmt"
	"net/url"
	"strconv"
	"time"
)

func RangoMes(año, mes int) (desde, hastaExclusivo time.Time, err error) {
	if año < 2000 || año > 2100 {
		return time.Time{}, time.Time{}, fmt.Errorf("año inválido")
	}
	if mes < 1 || mes > 12 {
		return time.Time{}, time.Time{}, fmt.Errorf("mes inválido")
	}
	desde = time.Date(año, time.Month(mes), 1, 0, 0, 0, 0, time.Local)
	hastaExclusivo = desde.AddDate(0, 1, 0)
	return desde, hastaExclusivo, nil
}

func ParseAñoMes(q url.Values) (año, mes int, err error) {
	sa, sm := q.Get("año"), q.Get("mes")
	if sa == "" && sm == "" {
		n := time.Now()
		return n.Year(), int(n.Month()), nil
	}
	if sa == "" || sm == "" {
		return 0, 0, fmt.Errorf("año y mes requeridos juntos")
	}
	año, err = strconv.Atoi(sa)
	if err != nil {
		return 0, 0, fmt.Errorf("año inválido")
	}
	mes, err = strconv.Atoi(sm)
	if err != nil {
		return 0, 0, fmt.Errorf("mes inválido")
	}
	_, _, err = RangoMes(año, mes)
	return año, mes, err
}
