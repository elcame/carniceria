package clientes

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type Cliente struct {
	ID         uuid.UUID `json:"id"`
	Nombre     string    `json:"nombre"`
	Telefono   string    `json:"telefono"`
	Documento  string    `json:"documento"`
}

type Compra struct {
	VentaID     uuid.UUID       `json:"ventaId"`
	Consecutivo int64           `json:"consecutivo"`
	Total       decimal.Decimal `json:"total"`
	Estado      string          `json:"estado"`
	CreadaEn    string          `json:"creadaEn"`
	SucursalID  uuid.UUID       `json:"sucursalId"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/clientes", h.listar)
	r.Post("/api/clientes", h.crear)
	r.Get("/api/clientes/{id}", h.obtener)
	r.Get("/api/clientes/{id}/compras", h.compras)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	rows, err := h.db.Query(r.Context(), `
		SELECT id, nombre, telefono, documento FROM clientes
		WHERE carniceria_id=$1
		  AND ($2='' OR nombre ILIKE '%'||$2||'%' OR telefono ILIKE '%'||$2||'%' OR documento ILIKE '%'||$2||'%')
		ORDER BY nombre LIMIT 100`, s.CarniceriaID, q)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []Cliente
	for rows.Next() {
		var c Cliente
		if err := rows.Scan(&c.ID, &c.Nombre, &c.Telefono, &c.Documento); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, c)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body Cliente
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if strings.TrimSpace(body.Nombre) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO clientes(carniceria_id, nombre, telefono, documento)
		VALUES($1,$2,$3,$4) RETURNING id, nombre, telefono, documento`,
		s.CarniceriaID, strings.TrimSpace(body.Nombre), strings.TrimSpace(body.Telefono), strings.TrimSpace(body.Documento),
	).Scan(&body.ID, &body.Nombre, &body.Telefono, &body.Documento)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, body)
}

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var c Cliente
	err = h.db.QueryRow(r.Context(), `
		SELECT id, nombre, telefono, documento FROM clientes
		WHERE id=$1 AND carniceria_id=$2`, id, s.CarniceriaID,
	).Scan(&c.ID, &c.Nombre, &c.Telefono, &c.Documento)
	if errors.Is(err, pgx.ErrNoRows) {
		plataforma.ErrorJSON(w, http.StatusNotFound, "cliente no encontrado")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, c)
}

func (h *Handler) compras(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT id, consecutivo, total, estado, creada_en::text, sucursal_id
		FROM ventas WHERE carniceria_id=$1 AND cliente_id=$2
		ORDER BY creada_en DESC LIMIT 100`, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []Compra
	for rows.Next() {
		var c Compra
		if err := rows.Scan(&c.VentaID, &c.Consecutivo, &c.Total, &c.Estado, &c.CreadaEn, &c.SucursalID); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, c)
	}
	plataforma.JSON(w, http.StatusOK, out)
}
