package negocio

import (
	"context"
	"encoding/json"
	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
)

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	r.With(plataforma.RequiereRol("dueno")).Get("/api/negocio", h.leer)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/negocio", h.guardar)
}

func (h *Handler) leer(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	m, err := h.db.Leer(r.Context(), "carnicerias", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if m == nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "negocio no encontrado")
		return
	}
	plataforma.JSON(w, http.StatusOK, Datos{
		Nombre:    tienda.Cadena(m, "nombre"),
		NIT:       tienda.Cadena(m, "nit"),
		Telefono:  tienda.Cadena(m, "telefono"),
		Direccion: tienda.Cadena(m, "direccion"),
	})
}

func (h *Handler) guardar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body Datos
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	datos, err := validarDatos(body)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	actual, err := h.db.Leer(r.Context(), "carnicerias", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if actual == nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "negocio no encontrado")
		return
	}
	anterior := Datos{
		Nombre:    tienda.Cadena(actual, "nombre"),
		NIT:       tienda.Cadena(actual, "nit"),
		Telefono:  tienda.Cadena(actual, "telefono"),
		Direccion: tienda.Cadena(actual, "direccion"),
	}
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Update(h.db.Ref("carnicerias", s.CarniceriaID.String()), []firestore.Update{
			{Path: "nombre", Value: datos.Nombre},
			{Path: "nit", Value: datos.NIT},
			{Path: "telefono", Value: datos.Telefono},
			{Path: "direccion", Value: datos.Direccion},
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionModificar,
			auditoria.EntidadNegocio,
			auditoria.IDPtr(s.CarniceriaID),
			auditoria.NombreActor(s)+" actualizó los datos del negocio",
			anterior,
			datos,
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, datos)
}
