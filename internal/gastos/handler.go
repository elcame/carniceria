package gastos

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type Gasto struct {
	ID             uuid.UUID       `json:"id"`
	SucursalID     uuid.UUID       `json:"sucursalId"`
	Categoria      string          `json:"categoria"`
	Monto          decimal.Decimal `json:"monto"`
	Nota           string          `json:"nota"`
	NombreEmpleado string          `json:"nombreEmpleado"`
	Fecha          string          `json:"fecha"`
}

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Resultado)
	r.With(ver).Get("/api/gastos", h.listar)
	r.With(ver).Post("/api/gastos", h.crear)
}

func gastoDe(id uuid.UUID, m map[string]any) Gasto {
	return Gasto{
		ID:             id,
		SucursalID:     tienda.UUID(m, "sucursalId"),
		Categoria:      tienda.Cadena(m, "categoria"),
		Monto:          tienda.Dinero(m, "monto"),
		Nota:           tienda.Cadena(m, "nota"),
		NombreEmpleado: tienda.Cadena(m, "nombreEmpleado"),
		Fecha:          tienda.Dia(m, "fecha"),
	}
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	desde := strings.TrimSpace(r.URL.Query().Get("desde"))
	hasta := strings.TrimSpace(r.URL.Query().Get("hasta"))
	var sucursal *uuid.UUID
	if q := strings.TrimSpace(r.URL.Query().Get("sucursalId")); q != "" {
		id, err := uuid.Parse(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "sucursal inválida")
			return
		}
		sucursal = &id
	}

	docs, err := h.db.Donde(r.Context(), "gastos", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	type fila struct {
		g      Gasto
		creado time.Time
	}
	var filas []fila
	if desde != "" && hasta != "" {
		if _, err := time.ParseInLocation("2006-01-02", desde, time.Local); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if _, err := time.ParseInLocation("2006-01-02", hasta, time.Local); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		for _, doc := range docs {
			m := tienda.Datos(doc)
			fecha := tienda.Dia(m, "fecha")
			if fecha < desde || fecha > hasta {
				continue
			}
			if sucursal != nil && tienda.UUID(m, "sucursalId") != *sucursal {
				continue
			}
			filas = append(filas, fila{g: gastoDe(tienda.ID(doc), m), creado: tienda.Fecha(m, "creadoEn")})
		}
	} else {
		mes := r.URL.Query().Get("mes")
		if mes == "" {
			mes = time.Now().Format("2006-01")
		}
		filtroSucursal := s.SucursalActiva
		if sucursal != nil {
			filtroSucursal = *sucursal
		}
		for _, doc := range docs {
			m := tienda.Datos(doc)
			fecha := tienda.Dia(m, "fecha")
			if tienda.UUID(m, "sucursalId") != filtroSucursal {
				continue
			}
			if len(fecha) < 7 || fecha[:7] != mes {
				continue
			}
			filas = append(filas, fila{g: gastoDe(tienda.ID(doc), m), creado: tienda.Fecha(m, "creadoEn")})
		}
	}
	sort.Slice(filas, func(i, j int) bool {
		if filas[i].g.Fecha != filas[j].g.Fecha {
			return filas[i].g.Fecha > filas[j].g.Fecha
		}
		return filas[i].creado.After(filas[j].creado)
	})
	out := make([]Gasto, 0, len(filas))
	for _, f := range filas {
		out = append(out, f.g)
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
	body.ID = uuid.New()
	body.SucursalID = s.SucursalActiva
	body.Nota = strings.TrimSpace(body.Nota)
	body.NombreEmpleado = strings.TrimSpace(body.NombreEmpleado)

	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Set(h.db.Ref("gastos", body.ID.String()), map[string]any{
			"carniceriaId":   s.CarniceriaID.String(),
			"sucursalId":     s.SucursalActiva.String(),
			"usuarioId":      s.UsuarioID.String(),
			"categoria":      body.Categoria,
			"monto":          tienda.Texto(body.Monto),
			"nota":           body.Nota,
			"nombreEmpleado": body.NombreEmpleado,
			"fecha":          body.Fecha,
			"creadoEn":       time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadGasto,
			auditoria.IDPtr(body.ID),
			fmt.Sprintf("%s registró un gasto de %s (%s)", auditoria.NombreActor(s), auditoria.FormatearPesos(body.Monto), body.Categoria),
			nil,
			map[string]any{
				"categoria":      body.Categoria,
				"monto":          body.Monto.String(),
				"fecha":          body.Fecha,
				"nota":           body.Nota,
				"nombreEmpleado": body.NombreEmpleado,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, body)
}
