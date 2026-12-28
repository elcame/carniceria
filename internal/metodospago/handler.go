package metodospago

import (
	"context"
	"encoding/json"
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
)

type Metodo struct {
	ID     uuid.UUID `json:"id"`
	Nombre string    `json:"nombre"`
	Activo bool      `json:"activo"`
}

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/metodos-pago", h.listar)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/metodos-pago", h.crear)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/metodos-pago/{id}", h.actualizar)
}

func metodoDe(id uuid.UUID, m map[string]any) Metodo {
	return Metodo{
		ID:     id,
		Nombre: tienda.Cadena(m, "nombre"),
		Activo: tienda.Bool(m, "activo"),
	}
}

func (h *Handler) puedeListar(r *http.Request) bool {
	s, _ := plataforma.SesionDe(r.Context())
	if s.Rol == "dueno" {
		return true
	}
	return acceso.Permitido(r.Context(), h.db, s, acceso.Proveedores, false) ||
		acceso.Permitido(r.Context(), h.db, s, acceso.Inventario, true)
}

func (h *Handler) Asegurar(ctx context.Context, carniceriaID uuid.UUID) error {
	return h.asegurarIniciales(ctx, carniceriaID)
}

func (h *Handler) asegurarIniciales(ctx context.Context, carniceriaID uuid.UUID) error {
	docs, err := h.db.Donde(ctx, "metodosPago", "carniceriaId", carniceriaID.String())
	if err != nil {
		return err
	}
	if len(docs) > 0 {
		return nil
	}
	ahora := time.Now()
	return h.db.EnTx(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		actuales, err := tienda.TxTodos(tx, h.db.Col("metodosPago").Where("carniceriaId", "==", carniceriaID.String()))
		if err != nil {
			return err
		}
		if len(actuales) > 0 {
			return nil
		}
		for _, nombre := range nombresIniciales() {
			id := uuid.New()
			if err := tx.Set(h.db.Ref("metodosPago", id.String()), map[string]any{
				"carniceriaId": carniceriaID.String(),
				"nombre":       nombre,
				"activo":       true,
				"creadoEn":     ahora,
			}); err != nil {
				return err
			}
		}
		return nil
	})
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	if !h.puedeListar(r) {
		plataforma.ErrorJSON(w, http.StatusForbidden, "no tiene permiso")
		return
	}
	s, _ := plataforma.SesionDe(r.Context())
	if err := h.asegurarIniciales(r.Context(), s.CarniceriaID); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	docs, err := h.db.Donde(r.Context(), "metodosPago", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	soloActivos := r.URL.Query().Get("activos") == "1"
	out := make([]Metodo, 0)
	for _, doc := range docs {
		m := metodoDe(tienda.ID(doc), tienda.Datos(doc))
		if soloActivos && !m.Activo {
			continue
		}
		out = append(out, m)
	}
	sort.Slice(out, func(i, j int) bool {
		return strings.ToLower(out[i].Nombre) < strings.ToLower(out[j].Nombre)
	})
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Nombre string `json:"nombre"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre, err := validarNombre(body.Nombre)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := h.asegurarIniciales(r.Context(), s.CarniceriaID); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if repetido, err := h.nombreRepetido(r.Context(), s.CarniceriaID, nombre, uuid.Nil); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	} else if repetido {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "ya existe un método con ese nombre")
		return
	}
	metodo := Metodo{ID: uuid.New(), Nombre: nombre, Activo: true}
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Set(h.db.Ref("metodosPago", metodo.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"nombre":       metodo.Nombre,
			"activo":       true,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadMetodoPago,
			auditoria.IDPtr(metodo.ID),
			auditoria.NombreActor(s)+" agregó el método de pago "+metodo.Nombre,
			nil,
			metodo,
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, metodo)
}

func (h *Handler) actualizar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Nombre string `json:"nombre"`
		Activo bool   `json:"activo"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre, err := validarNombre(body.Nombre)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	actual, err := h.db.Leer(r.Context(), "metodosPago", id.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if actual == nil || tienda.Cadena(actual, "carniceriaId") != s.CarniceriaID.String() {
		plataforma.ErrorJSON(w, http.StatusNotFound, "método no encontrado")
		return
	}
	if repetido, err := h.nombreRepetido(r.Context(), s.CarniceriaID, nombre, id); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	} else if repetido {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "ya existe un método con ese nombre")
		return
	}
	anterior := metodoDe(id, actual)
	nuevo := Metodo{ID: id, Nombre: nombre, Activo: body.Activo}
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Update(h.db.Ref("metodosPago", id.String()), []firestore.Update{
			{Path: "nombre", Value: nuevo.Nombre},
			{Path: "activo", Value: nuevo.Activo},
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionModificar,
			auditoria.EntidadMetodoPago,
			auditoria.IDPtr(id),
			auditoria.NombreActor(s)+" actualizó el método de pago "+nuevo.Nombre,
			anterior,
			nuevo,
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, nuevo)
}

func (h *Handler) nombreRepetido(ctx context.Context, carniceriaID uuid.UUID, nombre string, excepto uuid.UUID) (bool, error) {
	docs, err := h.db.Donde(ctx, "metodosPago", "carniceriaId", carniceriaID.String())
	if err != nil {
		return false, err
	}
	buscado := strings.ToLower(nombre)
	for _, doc := range docs {
		if tienda.ID(doc) == excepto {
			continue
		}
		if strings.ToLower(tienda.Cadena(tienda.Datos(doc), "nombre")) == buscado {
			return true, nil
		}
	}
	return false, nil
}

func CargarUsable(ctx context.Context, db *tienda.Cliente, carniceriaID, id uuid.UUID) (Metodo, error) {
	m, err := db.Leer(ctx, "metodosPago", id.String())
	if err != nil {
		return Metodo{}, err
	}
	if m == nil || tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return Metodo{}, errMetodo
	}
	metodo := metodoDe(id, m)
	if !metodoUsable(metodo.Activo) {
		return Metodo{}, errMetodoInactivo
	}
	return metodo, nil
}

type falloMetodo string

func (f falloMetodo) Error() string { return string(f) }

var (
	errMetodo         = falloMetodo("método de pago inválido")
	errMetodoInactivo = falloMetodo("ese método de pago está inactivo")
)
