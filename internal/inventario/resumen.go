package inventario

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type TopProducto struct {
	ProductoID     uuid.UUID       `json:"productoId"`
	ProductoNombre string          `json:"productoNombre"`
	Cantidad       decimal.Decimal `json:"cantidad"`
	Monto          decimal.Decimal `json:"monto"`
}

type TopProveedor struct {
	ProveedorID     uuid.UUID       `json:"proveedorId"`
	ProveedorNombre string          `json:"proveedorNombre"`
	Monto           decimal.Decimal `json:"monto"`
}

type ResumenEntradas struct {
	Año            int             `json:"año"`
	Mes            int             `json:"mes"`
	InversionTotal decimal.Decimal `json:"inversionTotal"`
	TopCantidad    *TopProducto    `json:"topCantidad"`
	TopMonto       *TopProducto    `json:"topMonto"`
	TopProveedor   *TopProveedor   `json:"topProveedor"`
}

func (h *Handler) resumenEntradas(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	año, mes, err := ParseAñoMes(r.URL.Query())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	desde, hasta, err := RangoMes(año, mes)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}

	res := ResumenEntradas{Año: año, Mes: mes}
	err = h.db.QueryRow(r.Context(), `
		SELECT COALESCE(SUM(cantidad * costo_unitario), 0)
		FROM entradas
		WHERE carniceria_id=$1 AND creada_en >= $2 AND creada_en < $3`,
		s.CarniceriaID, desde, hasta).Scan(&res.InversionTotal)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	res.TopCantidad, err = h.topProducto(r.Context(), `
		SELECT e.producto_id, pr.nombre,
		       COALESCE(SUM(e.cantidad), 0),
		       COALESCE(SUM(e.cantidad * e.costo_unitario), 0)
		FROM entradas e
		JOIN productos pr ON pr.id = e.producto_id
		WHERE e.carniceria_id=$1 AND e.creada_en >= $2 AND e.creada_en < $3
		GROUP BY e.producto_id, pr.nombre
		ORDER BY SUM(e.cantidad) DESC, pr.nombre, e.producto_id
		LIMIT 1`, s.CarniceriaID, desde, hasta)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	res.TopMonto, err = h.topProducto(r.Context(), `
		SELECT e.producto_id, pr.nombre,
		       COALESCE(SUM(e.cantidad), 0),
		       COALESCE(SUM(e.cantidad * e.costo_unitario), 0)
		FROM entradas e
		JOIN productos pr ON pr.id = e.producto_id
		WHERE e.carniceria_id=$1 AND e.creada_en >= $2 AND e.creada_en < $3
		GROUP BY e.producto_id, pr.nombre
		ORDER BY SUM(e.cantidad * e.costo_unitario) DESC, pr.nombre, e.producto_id
		LIMIT 1`, s.CarniceriaID, desde, hasta)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	res.TopProveedor, err = h.topProveedor(r.Context(), s.CarniceriaID, desde, hasta)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	plataforma.JSON(w, http.StatusOK, res)
}

func (h *Handler) topProducto(ctx context.Context, query string, args ...any) (*TopProducto, error) {
	var t TopProducto
	err := h.db.QueryRow(ctx, query, args...).Scan(
		&t.ProductoID, &t.ProductoNombre, &t.Cantidad, &t.Monto)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (h *Handler) topProveedor(ctx context.Context, carniceriaID uuid.UUID, desde, hasta time.Time) (*TopProveedor, error) {
	var t TopProveedor
	err := h.db.QueryRow(ctx, `
		SELECT e.proveedor_id, pv.nombre,
		       COALESCE(SUM(e.cantidad * e.costo_unitario), 0)
		FROM entradas e
		JOIN proveedores pv ON pv.id = e.proveedor_id
		WHERE e.carniceria_id=$1 AND e.creada_en >= $2 AND e.creada_en < $3
		  AND e.proveedor_id IS NOT NULL
		GROUP BY e.proveedor_id, pv.nombre
		ORDER BY SUM(e.cantidad * e.costo_unitario) DESC, pv.nombre, e.proveedor_id
		LIMIT 1`, carniceriaID, desde, hasta).Scan(
		&t.ProveedorID, &t.ProveedorNombre, &t.Monto)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}
