package auditoria

import (
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
)

type EventoVista struct {
	ID             uuid.UUID       `json:"id"`
	SucursalID     *uuid.UUID      `json:"sucursalId,omitempty"`
	SucursalNombre string          `json:"sucursalNombre"`
	UsuarioID      uuid.UUID       `json:"usuarioId"`
	UsuarioNombre  string          `json:"usuarioNombre"`
	Rol            string          `json:"rol"`
	Accion         string          `json:"accion"`
	Entidad        string          `json:"entidad"`
	EntidadID      *uuid.UUID      `json:"entidadId,omitempty"`
	Resumen        string          `json:"resumen"`
	Anterior       json.RawMessage `json:"anterior,omitempty"`
	Nuevo          json.RawMessage `json:"nuevo,omitempty"`
	CreadoEn       string          `json:"creadoEn"`
}

type RespuestaListado struct {
	Eventos []EventoVista `json:"eventos"`
	Total   int           `json:"total"`
	Limit   int           `json:"limit"`
	Offset  int           `json:"offset"`
	HayMas  bool          `json:"hayMas"`
}

type UsuarioFiltro struct {
	ID     uuid.UUID `json:"id"`
	Nombre string    `json:"nombre"`
	Rol    string    `json:"rol"`
}

type Handler struct {
	db *tienda.Cliente
}

func NuevoHandler(db *tienda.Cliente) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Auditoria)
	r.With(ver).Get("/api/auditoria", h.listar)
	r.With(ver).Get("/api/auditoria/usuarios", h.listarUsuarios)
}

func (h *Handler) listarUsuarios(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "usuarios", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := []UsuarioFiltro{}
	for _, doc := range docs {
		m := tienda.Datos(doc)
		out = append(out, UsuarioFiltro{ID: tienda.ID(doc), Nombre: tienda.Cadena(m, "nombre"), Rol: tienda.Cadena(m, "rol")})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Rol != out[j].Rol {
			return out[i].Rol == "dueno"
		}
		return out[i].Nombre < out[j].Nombre
	})
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	q := r.URL.Query()

	limit := 50
	if raw := strings.TrimSpace(q.Get("limit")); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || n < 1 || n > 100 {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "limit inválido")
			return
		}
		limit = n
	}
	offset := 0
	if raw := strings.TrimSpace(q.Get("offset")); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || n < 0 {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "offset inválido")
			return
		}
		offset = n
	}

	var desde, hasta time.Time
	if raw := strings.TrimSpace(q.Get("desde")); raw != "" {
		t, err := time.ParseInLocation("2006-01-02", raw, time.Local)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "fecha desde inválida")
			return
		}
		desde = t
	}
	if raw := strings.TrimSpace(q.Get("hasta")); raw != "" {
		t, err := time.ParseInLocation("2006-01-02", raw, time.Local)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "fecha hasta inválida")
			return
		}
		hasta = t.AddDate(0, 0, 1)
	}
	var usuario uuid.UUID
	if raw := strings.TrimSpace(q.Get("usuario")); raw != "" {
		uid, err := uuid.Parse(raw)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "usuario inválido")
			return
		}
		usuario = uid
	}
	entidad := strings.TrimSpace(q.Get("entidad"))
	accion := strings.TrimSpace(q.Get("accion"))

	docs, err := h.db.Donde(r.Context(), "auditoria", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	usuarios := map[string]string{}
	sucursales := map[string]string{}
	type fila struct {
		ev EventoVista
		t  time.Time
	}
	var filas []fila
	for _, doc := range docs {
		m := tienda.Datos(doc)
		creado := tienda.Fecha(m, "creadoEn")
		if !desde.IsZero() && creado.Before(desde) {
			continue
		}
		if !hasta.IsZero() && !creado.Before(hasta) {
			continue
		}
		uid := tienda.UUID(m, "usuarioId")
		if usuario != uuid.Nil && uid != usuario {
			continue
		}
		if entidad != "" && tienda.Cadena(m, "entidad") != entidad {
			continue
		}
		if accion != "" && tienda.Cadena(m, "accion") != accion {
			continue
		}
		nombre, ok := usuarios[uid.String()]
		if !ok {
			um, _ := h.db.Leer(r.Context(), "usuarios", uid.String())
			nombre = tienda.Cadena(um, "nombre")
			usuarios[uid.String()] = nombre
		}
		var sucID *uuid.UUID
		sucNombre := ""
		if sid := tienda.UUIDPtr(m, "sucursalId"); sid != nil {
			sucID = sid
			if n, ok := sucursales[sid.String()]; ok {
				sucNombre = n
			} else {
				sm, _ := h.db.Leer(r.Context(), "sucursales", sid.String())
				sucNombre = tienda.Cadena(sm, "nombre")
				sucursales[sid.String()] = sucNombre
			}
		}
		ev := EventoVista{
			ID: tienda.ID(doc), SucursalID: sucID, SucursalNombre: sucNombre,
			UsuarioID: uid, UsuarioNombre: nombre, Rol: tienda.Cadena(m, "rol"),
			Accion: tienda.Cadena(m, "accion"), Entidad: tienda.Cadena(m, "entidad"),
			EntidadID: tienda.UUIDPtr(m, "entidadId"), Resumen: tienda.Cadena(m, "resumen"),
			CreadoEn: creado.Format(time.RFC3339),
		}
		if ant := tienda.Cadena(m, "anterior"); ant != "" {
			ev.Anterior = json.RawMessage(ant)
		}
		if nvo := tienda.Cadena(m, "nuevo"); nvo != "" {
			ev.Nuevo = json.RawMessage(nvo)
		}
		filas = append(filas, fila{ev: ev, t: creado})
	}
	sort.Slice(filas, func(i, j int) bool {
		if !filas[i].t.Equal(filas[j].t) {
			return filas[i].t.After(filas[j].t)
		}
		return filas[i].ev.ID.String() > filas[j].ev.ID.String()
	})
	total := len(filas)
	if offset > total {
		offset = total
	}
	fin := offset + limit
	if fin > total {
		fin = total
	}
	eventos := make([]EventoVista, 0, fin-offset)
	for _, f := range filas[offset:fin] {
		eventos = append(eventos, f.ev)
	}
	plataforma.JSON(w, http.StatusOK, RespuestaListado{
		Eventos: eventos, Total: total, Limit: limit, Offset: offset, HayMas: offset+len(eventos) < total,
	})
}
