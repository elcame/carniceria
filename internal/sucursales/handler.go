package sucursales

import (
	"context"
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

type Sucursal struct {
	ID               uuid.UUID `json:"id"`
	Nombre           string    `json:"nombre"`
	Direccion        string    `json:"direccion"`
	FormatoImpresion string    `json:"formatoImpresion"`
	Activa           bool      `json:"activa"`
}

type Handler struct {
	db       *pgxpool.Pool
	sesiones *plataforma.GestorSesiones
}

func NuevoHandler(db *pgxpool.Pool, sesiones *plataforma.GestorSesiones) *Handler {
	return &Handler{db: db, sesiones: sesiones}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/sucursales", h.listar)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/sucursales", h.crear)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/sucursales/{id}", h.actualizar)
	r.Post("/api/sucursales/activa", h.activar)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	lista, err := h.listarPara(r.Context(), s)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, lista)
}

func (h *Handler) listarPara(ctx context.Context, s plataforma.Sesion) ([]Sucursal, error) {
	var rows pgx.Rows
	var err error
	if s.Rol == "dueno" {
		rows, err = h.db.Query(ctx, `
			SELECT id, nombre, direccion, formato_impresion, activa
			FROM sucursales WHERE carniceria_id=$1 ORDER BY creada_en`, s.CarniceriaID)
	} else {
		rows, err = h.db.Query(ctx, `
			SELECT s.id, s.nombre, s.direccion, s.formato_impresion, s.activa
			FROM sucursales s
			JOIN usuario_sucursales us ON us.sucursal_id=s.id
			WHERE us.usuario_id=$1 AND s.carniceria_id=$2
			ORDER BY s.creada_en`, s.UsuarioID, s.CarniceriaID)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Sucursal
	for rows.Next() {
		var x Sucursal
		if err := rows.Scan(&x.ID, &x.Nombre, &x.Direccion, &x.FormatoImpresion, &x.Activa); err != nil {
			return nil, err
		}
		out = append(out, x)
	}
	return out, rows.Err()
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Nombre    string `json:"nombre"`
		Direccion string `json:"direccion"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if strings.TrimSpace(body.Nombre) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	var x Sucursal
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO sucursales(carniceria_id, nombre, direccion)
		VALUES($1,$2,$3)
		RETURNING id, nombre, direccion, formato_impresion, activa`,
		s.CarniceriaID, strings.TrimSpace(body.Nombre), strings.TrimSpace(body.Direccion),
	).Scan(&x.ID, &x.Nombre, &x.Direccion, &x.FormatoImpresion, &x.Activa)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, x)
}

func (h *Handler) actualizar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Nombre           string `json:"nombre"`
		Direccion        string `json:"direccion"`
		FormatoImpresion string `json:"formatoImpresion"`
		Activa           *bool  `json:"activa"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	formato := body.FormatoImpresion
	if formato == "" {
		formato = "ticket80"
	}
	if formato != "ticket80" && formato != "ticket58" && formato != "carta" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "formato inválido")
		return
	}
	activa := true
	if body.Activa != nil {
		activa = *body.Activa
	}
	var x Sucursal
	err = h.db.QueryRow(r.Context(), `
		UPDATE sucursales
		SET nombre=$1, direccion=$2, formato_impresion=$3, activa=$4
		WHERE id=$5 AND carniceria_id=$6
		RETURNING id, nombre, direccion, formato_impresion, activa`,
		strings.TrimSpace(body.Nombre), strings.TrimSpace(body.Direccion), formato, activa, id, s.CarniceriaID,
	).Scan(&x.ID, &x.Nombre, &x.Direccion, &x.FormatoImpresion, &x.Activa)
	if errors.Is(err, pgx.ErrNoRows) {
		plataforma.ErrorJSON(w, http.StatusNotFound, "sucursal no encontrada")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, x)
}

func (h *Handler) activar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		SucursalID uuid.UUID `json:"sucursalId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	lista, err := h.listarPara(r.Context(), s)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	ok := false
	for _, x := range lista {
		if x.ID == body.SucursalID && x.Activa {
			ok = true
			break
		}
	}
	if !ok {
		plataforma.ErrorJSON(w, http.StatusForbidden, "sucursal no permitida")
		return
	}
	s.SucursalActiva = body.SucursalID
	if !h.sesiones.Actualizar(r, s) {
		plataforma.ErrorJSON(w, http.StatusUnauthorized, "sesión inválida")
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]any{"sucursalActiva": body.SucursalID})
}

func PuedeUsarSucursal(ctx context.Context, db *pgxpool.Pool, s plataforma.Sesion, sucursalID uuid.UUID) bool {
	if s.Rol == "dueno" {
		var ok bool
		_ = db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM sucursales WHERE id=$1 AND carniceria_id=$2 AND activa=TRUE)`,
			sucursalID, s.CarniceriaID).Scan(&ok)
		return ok
	}
	var ok bool
	_ = db.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM usuario_sucursales us
			JOIN sucursales s ON s.id=us.sucursal_id
			WHERE us.usuario_id=$1 AND us.sucursal_id=$2 AND s.carniceria_id=$3 AND s.activa=TRUE
		)`, s.UsuarioID, sucursalID, s.CarniceriaID).Scan(&ok)
	return ok
}
