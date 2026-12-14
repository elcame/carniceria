package gastos

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type Gasto struct {
	ID              uuid.UUID       `json:"id"`
	SucursalID      uuid.UUID       `json:"sucursalId"`
	Categoria       string          `json:"categoria"`
	Monto           decimal.Decimal `json:"monto"`
	Nota            string          `json:"nota"`
	NombreEmpleado  string          `json:"nombreEmpleado"`
	Fecha           string          `json:"fecha"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/gastos", h.listar)
	r.Post("/api/gastos", h.crear)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	mes := r.URL.Query().Get("mes")
	if mes == "" {
		mes = time.Now().Format("2006-01")
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT id, sucursal_id, categoria, monto, nota, nombre_empleado, fecha::text
		FROM gastos
		WHERE carniceria_id=$1 AND sucursal_id=$2 AND to_char(fecha,'YYYY-MM')=$3
		ORDER BY fecha DESC, creado_en DESC`, s.CarniceriaID, s.SucursalActiva, mes)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []Gasto
	for rows.Next() {
		var g Gasto
		if err := rows.Scan(&g.ID, &g.SucursalID, &g.Categoria, &g.Monto, &g.Nota, &g.NombreEmpleado, &g.Fecha); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, g)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body Gasto
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	switch body.Categoria {
	case "nomina", "luz", "arriendo", "agua", "otro":
	default:
		plataforma.ErrorJSON(w, http.StatusBadRequest, "categoría inválida")
		return
	}
	if body.Monto.IsNegative() {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "monto inválido")
		return
	}
	if body.Categoria == "nomina" && strings.TrimSpace(body.NombreEmpleado) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre del empleado requerido")
		return
	}
	if body.Fecha == "" {
		body.Fecha = time.Now().Format("2006-01-02")
	}
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO gastos(carniceria_id, sucursal_id, usuario_id, categoria, monto, nota, nombre_empleado, fecha)
		VALUES($1,$2,$3,$4,$5,$6,$7,$8::date)
		RETURNING id, sucursal_id, categoria, monto, nota, nombre_empleado, fecha::text`,
		s.CarniceriaID, s.SucursalActiva, s.UsuarioID, body.Categoria, body.Monto,
		strings.TrimSpace(body.Nota), strings.TrimSpace(body.NombreEmpleado), body.Fecha,
	).Scan(&body.ID, &body.SucursalID, &body.Categoria, &body.Monto, &body.Nota, &body.NombreEmpleado, &body.Fecha)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, body)
}
