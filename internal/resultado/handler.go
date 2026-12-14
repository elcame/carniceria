package resultado

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type Resumen struct {
	Desde          string          `json:"desde"`
	Hasta          string          `json:"hasta"`
	SucursalID     *uuid.UUID      `json:"sucursalId,omitempty"`
	Ventas         decimal.Decimal `json:"ventas"`
	CostoVendido   decimal.Decimal `json:"costoVendido"`
	Gastos         decimal.Decimal `json:"gastos"`
	Resultado      decimal.Decimal `json:"resultado"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.With(plataforma.RequiereRol("dueno")).Get("/api/resultado", h.obtener)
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

	var ventas, costo decimal.Decimal
	err := h.db.QueryRow(r.Context(), `
		SELECT COALESCE(SUM(v.total),0),
		       COALESCE(SUM(vi.cantidad * vi.costo_unitario),0)
		FROM ventas v
		LEFT JOIN venta_items vi ON vi.venta_id=v.id
		WHERE v.carniceria_id=$1
		  AND v.estado='vigente'
		  AND v.creada_en::date BETWEEN $2::date AND $3::date
		  AND ($4::uuid IS NULL OR v.sucursal_id=$4)`,
		s.CarniceriaID, desde, hasta, sucursal,
	).Scan(&ventas, &costo)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	var gastos decimal.Decimal
	err = h.db.QueryRow(r.Context(), `
		SELECT COALESCE(SUM(monto),0) FROM gastos
		WHERE carniceria_id=$1
		  AND fecha BETWEEN $2::date AND $3::date
		  AND ($4::uuid IS NULL OR sucursal_id=$4)`,
		s.CarniceriaID, desde, hasta, sucursal,
	).Scan(&gastos)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	plataforma.JSON(w, http.StatusOK, Resumen{
		Desde: desde, Hasta: hasta, SucursalID: sucursal,
		Ventas: ventas, CostoVendido: costo.Round(2), Gastos: gastos,
		Resultado: ventas.Sub(costo).Sub(gastos).Round(2),
	})
}
