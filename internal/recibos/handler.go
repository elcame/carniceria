package recibos

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type Recibo struct {
	Consecutivo  int64           `json:"consecutivo"`
	Estado       string          `json:"estado"`
	Negocio      string          `json:"negocio"`
	NIT          string          `json:"nit"`
	Telefono     string          `json:"telefono"`
	Direccion    string          `json:"direccion"`
	Sucursal     string          `json:"sucursal"`
	Cajero       string          `json:"cajero"`
	Fecha        string          `json:"fecha"`
	Total        decimal.Decimal `json:"total"`
	Formato      string          `json:"formato"`
	Items        []Item          `json:"items"`
}

type Item struct {
	Nombre   string          `json:"nombre"`
	Cantidad decimal.Decimal `json:"cantidad"`
	Precio   decimal.Decimal `json:"precio"`
	Subtotal decimal.Decimal `json:"subtotal"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/recibos/{ventaId}", h.obtener)
}

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	ventaID, err := uuid.Parse(chi.URLParam(r, "ventaId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}

	var recibo Recibo
	var sucursalID uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		SELECT v.consecutivo, v.estado, v.total, v.creada_en::text, v.sucursal_id,
		       c.nombre, c.nit, c.telefono, c.direccion,
		       s.nombre, s.formato_impresion, u.nombre
		FROM ventas v
		JOIN carnicerias c ON c.id=v.carniceria_id
		JOIN sucursales s ON s.id=v.sucursal_id
		JOIN usuarios u ON u.id=v.usuario_id
		WHERE v.id=$1 AND v.carniceria_id=$2`, ventaID, s.CarniceriaID,
	).Scan(&recibo.Consecutivo, &recibo.Estado, &recibo.Total, &recibo.Fecha, &sucursalID,
		&recibo.Negocio, &recibo.NIT, &recibo.Telefono, &recibo.Direccion,
		&recibo.Sucursal, &recibo.Formato, &recibo.Cajero)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "recibo no encontrado")
		return
	}

	rows, err := h.db.Query(r.Context(), `
		SELECT p.nombre, vi.cantidad, vi.precio_unitario, vi.subtotal
		FROM venta_items vi JOIN productos p ON p.id=vi.producto_id
		WHERE vi.venta_id=$1`, ventaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	for rows.Next() {
		var it Item
		if err := rows.Scan(&it.Nombre, &it.Cantidad, &it.Precio, &it.Subtotal); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		recibo.Items = append(recibo.Items, it)
	}
	plataforma.JSON(w, http.StatusOK, recibo)
}
