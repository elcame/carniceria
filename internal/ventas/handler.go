package ventas

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type ItemReq struct {
	ProductoID     uuid.UUID       `json:"productoId"`
	Cantidad       decimal.Decimal `json:"cantidad"`
	PrecioUnitario decimal.Decimal `json:"precioUnitario"`
}

type CrearReq struct {
	ClienteID *uuid.UUID `json:"clienteId"`
	Items     []ItemReq  `json:"items"`
}

type ItemVista struct {
	ProductoID     uuid.UUID       `json:"productoId"`
	Nombre         string          `json:"nombre,omitempty"`
	Cantidad       decimal.Decimal `json:"cantidad"`
	PrecioUnitario decimal.Decimal `json:"precioUnitario"`
	CostoUnitario  *decimal.Decimal `json:"costoUnitario,omitempty"`
	Subtotal       decimal.Decimal `json:"subtotal"`
}

type VentaVista struct {
	ID               uuid.UUID   `json:"id"`
	SucursalID       uuid.UUID   `json:"sucursalId"`
	ClienteID        *uuid.UUID  `json:"clienteId,omitempty"`
	Consecutivo      int64       `json:"consecutivo"`
	Estado           string      `json:"estado"`
	Total            decimal.Decimal `json:"total"`
	MotivoAnulacion  string      `json:"motivoAnulacion,omitempty"`
	CreadaEn         string      `json:"creadaEn"`
	Items            []ItemVista `json:"items,omitempty"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/ventas", h.listar)
	r.Get("/api/ventas/{id}", h.obtener)
	r.Post("/api/ventas", h.crear)
	r.Post("/api/ventas/{id}/anular", h.anular)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	dia := r.URL.Query().Get("fecha")
	if dia == "" {
		dia = time.Now().Format("2006-01-02")
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT id, sucursal_id, cliente_id, consecutivo, estado, total, motivo_anulacion, creada_en::text
		FROM ventas
		WHERE carniceria_id=$1 AND sucursal_id=$2 AND creada_en::date=$3::date
		ORDER BY creada_en DESC`, s.CarniceriaID, s.SucursalActiva, dia)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []VentaVista
	for rows.Next() {
		var v VentaVista
		if err := rows.Scan(&v.ID, &v.SucursalID, &v.ClienteID, &v.Consecutivo, &v.Estado, &v.Total, &v.MotivoAnulacion, &v.CreadaEn); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, v)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	v, err := h.cargar(r.Context(), s, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "venta no encontrada")
		return
	}
	plataforma.JSON(w, http.StatusOK, v)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var req CrearReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if len(req.Items) == 0 {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "agregue al menos un producto")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback(r.Context())

	var consecutivo int64
	if err := tx.QueryRow(r.Context(), `
		UPDATE consecutivos SET ultimo = ultimo + 1
		WHERE carniceria_id=$1 RETURNING ultimo`, s.CarniceriaID).Scan(&consecutivo); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	total := decimal.Zero
	type linea struct {
		ItemReq
		Costo    decimal.Decimal
		Subtotal decimal.Decimal
		Nombre   string
	}
	var lineas []linea
	for _, it := range req.Items {
		if it.Cantidad.LessThanOrEqual(decimal.Zero) || it.PrecioUnitario.IsNegative() {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "ítem inválido")
			return
		}
		var nombre string
		err := tx.QueryRow(r.Context(), `
			SELECT nombre FROM productos
			WHERE id=$1 AND carniceria_id=$2 AND activo=TRUE`, it.ProductoID, s.CarniceriaID,
		).Scan(&nombre)
		if errors.Is(err, pgx.ErrNoRows) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "producto inválido")
			return
		}
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		var cant, costo decimal.Decimal
		err = tx.QueryRow(r.Context(), `
			SELECT cantidad, costo_promedio FROM existencias
			WHERE sucursal_id=$1 AND producto_id=$2 FOR UPDATE`, s.SucursalActiva, it.ProductoID,
		).Scan(&cant, &costo)
		if errors.Is(err, pgx.ErrNoRows) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "existencia insuficiente de "+nombre)
			return
		}
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if cant.LessThan(it.Cantidad) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "existencia insuficiente de "+nombre)
			return
		}
		nueva := cant.Sub(it.Cantidad)
		if _, err := tx.Exec(r.Context(), `
			INSERT INTO existencias(sucursal_id, producto_id, cantidad, costo_promedio)
			VALUES($1,$2,$3,$4)
			ON CONFLICT (sucursal_id, producto_id)
			DO UPDATE SET cantidad=EXCLUDED.cantidad`,
			s.SucursalActiva, it.ProductoID, nueva, costo); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		sub := it.Cantidad.Mul(it.PrecioUnitario).Round(2)
		total = total.Add(sub)
		lineas = append(lineas, linea{ItemReq: it, Costo: costo, Subtotal: sub, Nombre: nombre})
	}

	var ventaID uuid.UUID
	err = tx.QueryRow(r.Context(), `
		INSERT INTO ventas(carniceria_id, sucursal_id, usuario_id, cliente_id, consecutivo, total)
		VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
		s.CarniceriaID, s.SucursalActiva, s.UsuarioID, req.ClienteID, consecutivo, total,
	).Scan(&ventaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	items := make([]ItemVista, 0, len(lineas))
	for _, l := range lineas {
		if _, err := tx.Exec(r.Context(), `
			INSERT INTO venta_items(venta_id, producto_id, cantidad, precio_unitario, costo_unitario, subtotal)
			VALUES($1,$2,$3,$4,$5,$6)`,
			ventaID, l.ProductoID, l.Cantidad, l.PrecioUnitario, l.Costo, l.Subtotal); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		iv := ItemVista{
			ProductoID: l.ProductoID, Nombre: l.Nombre, Cantidad: l.Cantidad,
			PrecioUnitario: l.PrecioUnitario, Subtotal: l.Subtotal,
		}
		if s.Rol == "dueno" {
			c := l.Costo
			iv.CostoUnitario = &c
		}
		items = append(items, iv)
	}

	if err := tx.Commit(r.Context()); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, VentaVista{
		ID: ventaID, SucursalID: s.SucursalActiva, ClienteID: req.ClienteID,
		Consecutivo: consecutivo, Estado: "vigente", Total: total,
		CreadaEn: time.Now().Format(time.RFC3339), Items: items,
	})
}

func (h *Handler) anular(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Motivo string `json:"motivo"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Motivo) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "motivo requerido")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback(r.Context())

	var estado string
	var sucursalID uuid.UUID
	var creada time.Time
	err = tx.QueryRow(r.Context(), `
		SELECT estado, sucursal_id, creada_en FROM ventas
		WHERE id=$1 AND carniceria_id=$2 FOR UPDATE`, id, s.CarniceriaID,
	).Scan(&estado, &sucursalID, &creada)
	if errors.Is(err, pgx.ErrNoRows) {
		plataforma.ErrorJSON(w, http.StatusNotFound, "venta no encontrada")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if estado != "vigente" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "la venta ya está anulada")
		return
	}
	if s.Rol == "cajero" {
		if sucursalID != s.SucursalActiva || creada.Format("2006-01-02") != time.Now().Format("2006-01-02") {
			plataforma.ErrorJSON(w, http.StatusForbidden, "no puede anular esta venta")
			return
		}
	}

	rows, err := tx.Query(r.Context(), `
		SELECT producto_id, cantidad FROM venta_items WHERE venta_id=$1`, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	type restock struct {
		ProductoID uuid.UUID
		Cantidad   decimal.Decimal
	}
	var items []restock
	for rows.Next() {
		var it restock
		if err := rows.Scan(&it.ProductoID, &it.Cantidad); err != nil {
			rows.Close()
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		items = append(items, it)
	}
	rows.Close()

	for _, it := range items {
		if _, err := tx.Exec(r.Context(), `
			INSERT INTO existencias(sucursal_id, producto_id, cantidad, costo_promedio)
			VALUES($1,$2,$3,0)
			ON CONFLICT (sucursal_id, producto_id)
			DO UPDATE SET cantidad = existencias.cantidad + EXCLUDED.cantidad`,
			sucursalID, it.ProductoID, it.Cantidad); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
	}

	if _, err := tx.Exec(r.Context(), `
		UPDATE ventas SET estado='anulada', motivo_anulacion=$1, anulada_por=$2, anulada_en=now()
		WHERE id=$3`, strings.TrimSpace(body.Motivo), s.UsuarioID, id); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"estado": "anulada"})
}

func (h *Handler) cargar(ctx context.Context, s plataforma.Sesion, id uuid.UUID) (VentaVista, error) {
	var v VentaVista
	err := h.db.QueryRow(ctx, `
		SELECT id, sucursal_id, cliente_id, consecutivo, estado, total, motivo_anulacion, creada_en::text
		FROM ventas WHERE id=$1 AND carniceria_id=$2`, id, s.CarniceriaID,
	).Scan(&v.ID, &v.SucursalID, &v.ClienteID, &v.Consecutivo, &v.Estado, &v.Total, &v.MotivoAnulacion, &v.CreadaEn)
	if err != nil {
		return VentaVista{}, err
	}
	rows, err := h.db.Query(ctx, `
		SELECT vi.producto_id, p.nombre, vi.cantidad, vi.precio_unitario, vi.costo_unitario, vi.subtotal
		FROM venta_items vi
		JOIN productos p ON p.id=vi.producto_id
		WHERE vi.venta_id=$1`, id)
	if err != nil {
		return VentaVista{}, err
	}
	defer rows.Close()
	for rows.Next() {
		var it ItemVista
		var costo decimal.Decimal
		if err := rows.Scan(&it.ProductoID, &it.Nombre, &it.Cantidad, &it.PrecioUnitario, &costo, &it.Subtotal); err != nil {
			return VentaVista{}, err
		}
		if s.Rol == "dueno" {
			c := costo
			it.CostoUnitario = &c
		}
		v.Items = append(v.Items, it)
	}
	return v, rows.Err()
}
