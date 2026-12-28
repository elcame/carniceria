package resultado

import (
	"fmt"
	"net/http"
	"sort"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type DiaVenta struct {
	Fecha    string          `json:"fecha"`
	Total    decimal.Decimal `json:"total"`
	Cantidad int             `json:"cantidad"`
}

type Resumen struct {
	Desde        string          `json:"desde"`
	Hasta        string          `json:"hasta"`
	SucursalID   *uuid.UUID      `json:"sucursalId,omitempty"`
	Ventas       decimal.Decimal `json:"ventas"`
	CostoVendido decimal.Decimal `json:"costoVendido"`
	Gastos       decimal.Decimal `json:"gastos"`
	Resultado    decimal.Decimal `json:"resultado"`
	Dias         []DiaVenta      `json:"dias"`
}

type Handler struct {
	db *tienda.Cliente
}

func NuevoHandler(db *tienda.Cliente) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	verCifras := acceso.Modificar(h.db, acceso.Resultado)
	r.With(verCifras).Get("/api/resultado", h.obtener)
	r.With(verCifras).Get("/api/resultado/dias/{fecha}", h.detalleDia)
}

func ventaEnRango(m map[string]any, carniceriaID uuid.UUID, desde, hasta string, sucursal *uuid.UUID) bool {
	if tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return false
	}
	if tienda.Cadena(m, "estado") != "vigente" {
		return false
	}
	dia := tienda.Dia(m, "creadaEn")
	if dia < desde || dia > hasta {
		return false
	}
	if sucursal != nil && tienda.UUID(m, "sucursalId") != *sucursal {
		return false
	}
	return true
}

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	desde := r.URL.Query().Get("desde")
	hasta := r.URL.Query().Get("hasta")
	if desde == "" {
		desde = time.Now().Format("2006-01") + "-01"
	}
	if hasta == "" {
		hasta = time.Now().Format("2006-01-02")
	}

	var sucursal *uuid.UUID
	if q := r.URL.Query().Get("sucursalId"); q != "" {
		id, err := uuid.Parse(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "sucursal inválida")
			return
		}
		sucursal = &id
	}

	docs, err := h.db.Donde(r.Context(), "ventas", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	ventas := decimal.Zero
	costo := decimal.Zero
	porDia := map[string]DiaVenta{}
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if !ventaEnRango(m, s.CarniceriaID, desde, hasta, sucursal) {
			continue
		}
		total := tienda.Dinero(m, "total")
		ventas = ventas.Add(total)
		for _, item := range tienda.Mapas(m["items"]) {
			costo = costo.Add(tienda.Dinero(item, "cantidad").Mul(tienda.Dinero(item, "costoUnitario")))
		}
		dia := tienda.Dia(m, "creadaEn")
		acc := porDia[dia]
		acc.Fecha = dia
		acc.Total = acc.Total.Add(total)
		acc.Cantidad++
		porDia[dia] = acc
	}

	dias, err := serieDias(desde, hasta, porDia)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	gastoDocs, err := h.db.Donde(r.Context(), "gastos", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	gastos := decimal.Zero
	for _, doc := range gastoDocs {
		m := tienda.Datos(doc)
		fecha := tienda.Dia(m, "fecha")
		if fecha < desde || fecha > hasta {
			continue
		}
		if sucursal != nil && tienda.UUID(m, "sucursalId") != *sucursal {
			continue
		}
		gastos = gastos.Add(tienda.Dinero(m, "monto"))
	}

	plataforma.JSON(w, http.StatusOK, Resumen{
		Desde: desde, Hasta: hasta, SucursalID: sucursal,
		Ventas: ventas, CostoVendido: costo.Round(2), Gastos: gastos,
		Resultado: ventas.Sub(costo).Sub(gastos).Round(2),
		Dias:      dias,
	})
}

func serieDias(desde, hasta string, porDia map[string]DiaVenta) ([]DiaVenta, error) {
	inicio, err := time.ParseInLocation("2006-01-02", desde, time.Local)
	if err != nil {
		return nil, fmt.Errorf("fecha desde inválida")
	}
	fin, err := time.ParseInLocation("2006-01-02", hasta, time.Local)
	if err != nil {
		return nil, fmt.Errorf("fecha hasta inválida")
	}
	out := make([]DiaVenta, 0)
	for d := fin; !d.Before(inicio); d = d.AddDate(0, 0, -1) {
		clave := d.Format("2006-01-02")
		if acc, ok := porDia[clave]; ok {
			out = append(out, acc)
			continue
		}
		out = append(out, DiaVenta{Fecha: clave, Total: decimal.Zero, Cantidad: 0})
	}
	return out, nil
}

type lineaDia struct {
	Nombre   string          `json:"nombre"`
	Unidad   string          `json:"unidad"`
	Cantidad decimal.Decimal `json:"cantidad"`
	Subtotal decimal.Decimal `json:"subtotal"`
}

type ventaDia struct {
	ID            uuid.UUID       `json:"id"`
	Consecutivo   int64           `json:"consecutivo"`
	ClienteNombre string          `json:"clienteNombre"`
	Hora          string          `json:"hora"`
	Total         decimal.Decimal `json:"total"`
	Items         []lineaDia      `json:"items"`
}

func horaDe(m map[string]any) string {
	t := tienda.Fecha(m, "creadaEn")
	if t.IsZero() {
		if s := tienda.Cadena(m, "creadaEn"); s != "" {
			if parsed, err := time.Parse(time.RFC3339, s); err == nil {
				t = parsed
			}
		}
	}
	if t.IsZero() {
		return ""
	}
	return t.In(time.Local).Format("15:04")
}

func (h *Handler) detalleDia(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	fecha := chi.URLParam(r, "fecha")
	if _, err := time.Parse("2006-01-02", fecha); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "fecha inválida")
		return
	}
	var sucursal *uuid.UUID
	if q := r.URL.Query().Get("sucursalId"); q != "" {
		id, err := uuid.Parse(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "sucursal inválida")
			return
		}
		sucursal = &id
	}

	docs, err := h.db.Donde(r.Context(), "ventas", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	type fila struct {
		v      ventaDia
		creada time.Time
	}
	var filas []fila
	clientes := map[string]string{}
	productos := map[string]map[string]any{}
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "estado") != "vigente" {
			continue
		}
		if tienda.Dia(m, "creadaEn") != fecha {
			continue
		}
		if sucursal != nil && tienda.UUID(m, "sucursalId") != *sucursal {
			continue
		}
		clienteNombre := ""
		if cid := tienda.UUIDPtr(m, "clienteId"); cid != nil {
			if n, ok := clientes[cid.String()]; ok {
				clienteNombre = n
			} else {
				cm, err := h.db.Leer(r.Context(), "clientes", cid.String())
				if err != nil {
					plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
					return
				}
				clienteNombre = tienda.Cadena(cm, "nombre")
				clientes[cid.String()] = clienteNombre
			}
		}
		items := make([]lineaDia, 0)
		for _, item := range tienda.Mapas(m["items"]) {
			pid := tienda.UUID(item, "productoId")
			nombre, unidad := "", ""
			cantidad := tienda.Dinero(item, "cantidad")
			subtotal := tienda.Dinero(item, "subtotal")
			if pid != uuid.Nil {
				pm, ok := productos[pid.String()]
				if !ok {
					var err error
					pm, err = h.db.Leer(r.Context(), "productos", pid.String())
					if err != nil {
						plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
						return
					}
					productos[pid.String()] = pm
				}
				nombre = tienda.Cadena(pm, "nombre")
				unidad = tienda.Cadena(pm, "unidad")
			}
			if nombre != "" && cantidad.GreaterThan(decimal.Zero) {
				items = append(items, lineaDia{
					Nombre: nombre, Unidad: unidad, Cantidad: cantidad, Subtotal: subtotal,
				})
			}
		}
		sort.Slice(items, func(i, j int) bool { return items[i].Nombre < items[j].Nombre })
		filas = append(filas, fila{
			v: ventaDia{
				ID: tienda.ID(doc), Consecutivo: tienda.Entero64(m, "consecutivo"),
				ClienteNombre: clienteNombre, Hora: horaDe(m), Total: tienda.Dinero(m, "total"),
				Items: items,
			},
			creada: tienda.Fecha(m, "creadaEn"),
		})
	}
	sort.Slice(filas, func(i, j int) bool {
		if !filas[i].creada.Equal(filas[j].creada) {
			return filas[i].creada.Before(filas[j].creada)
		}
		return filas[i].v.Consecutivo < filas[j].v.Consecutivo
	})
	ventas := make([]ventaDia, 0, len(filas))
	for _, f := range filas {
		ventas = append(ventas, f.v)
	}
	plataforma.JSON(w, http.StatusOK, map[string]any{"fecha": fecha, "ventas": ventas})
}
