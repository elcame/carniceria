package inventario

import (
	"net/url"
	"testing"
	"time"
)

func TestRangoMes(t *testing.T) {
	desde, hasta, err := RangoMes(2026, 12)
	if err != nil {
		t.Fatal(err)
	}
	if !desde.Equal(time.Date(2026, 12, 1, 0, 0, 0, 0, time.Local)) {
		t.Fatalf("desde=%v", desde)
	}
	if !hasta.Equal(time.Date(2027, 1, 1, 0, 0, 0, 0, time.Local)) {
		t.Fatalf("hasta=%v", hasta)
	}
}

func TestParseAñoMesKeys(t *testing.T) {
	q := url.Values{}
	q.Set("año", "2026")
	q.Set("mes", "3")
	año, mes, err := ParseAñoMes(q)
	if err != nil || año != 2026 || mes != 3 {
		t.Fatalf("got %d %d %v", año, mes, err)
	}
}
