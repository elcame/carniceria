package proveedores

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
)

type Proveedor struct {
	ID       uuid.UUID `json:"id"`
	Nombre   string    `json:"nombre"`
	NIT      string    `json:"nit"`
	Telefono string    `json:"telefono"`
	Contacto string    `json:"contacto"`
	Notas    string    `json:"notas"`
	Activo   bool      `json:"activo"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.With(plataforma.RequiereRol("dueno")).Get("/api/proveedores", h.listar)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/proveedores", h.crear)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/proveedores/{id}", h.actualizar)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	soloActivos := r.URL.Query().Get("activos") == "1"
	rows, err := h.db.Query(r.Context(), `
		SELECT id, nombre, nit, telefono, contacto, notas, activo
		FROM proveedores
		WHERE carniceria_id=$1 AND ($2=FALSE OR activo=TRUE)
		ORDER BY nombre`, s.CarniceriaID, soloActivos)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	out := make([]Proveedor, 0)
	for rows.Next() {
		var p Proveedor
		if err := rows.Scan(&p.ID, &p.Nombre, &p.NIT, &p.Telefono, &p.Contacto, &p.Notas, &p.Activo); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, p)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body Proveedor
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO proveedores(carniceria_id, nombre, nit, telefono, contacto, notas)
		VALUES($1,$2,$3,$4,$5,$6)
		RETURNING id, nombre, nit, telefono, contacto, notas, activo`,
		s.CarniceriaID, nombre, strings.TrimSpace(body.NIT), strings.TrimSpace(body.Telefono),
		strings.TrimSpace(body.Contacto), strings.TrimSpace(body.Notas),
	).Scan(&body.ID, &body.Nombre, &body.NIT, &body.Telefono, &body.Contacto, &body.Notas, &body.Activo)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, body)
}

func (h *Handler) actualizar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body Proveedor
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	err = h.db.QueryRow(r.Context(), `
		UPDATE proveedores
		SET nombre=$1, nit=$2, telefono=$3, contacto=$4, notas=$5, activo=$6
		WHERE id=$7 AND carniceria_id=$8
		RETURNING id, nombre, nit, telefono, contacto, notas, activo`,
		nombre, strings.TrimSpace(body.NIT), strings.TrimSpace(body.Telefono),
		strings.TrimSpace(body.Contacto), strings.TrimSpace(body.Notas), body.Activo,
		id, s.CarniceriaID,
	).Scan(&body.ID, &body.Nombre, &body.NIT, &body.Telefono, &body.Contacto, &body.Notas, &body.Activo)
	if errors.Is(err, pgx.ErrNoRows) {
		plataforma.ErrorJSON(w, http.StatusNotFound, "proveedor no encontrado")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, body)
}
