package proveedores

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
	"github.com/pc/carniceria/internal/compras"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type Proveedor struct {
	ID       uuid.UUID       `json:"id"`
	Numero   int             `json:"numero"`
	Nombre   string          `json:"nombre"`
	NIT      string          `json:"nit"`
	Telefono string          `json:"telefono"`
	Contacto string          `json:"contacto"`
	Notas    string          `json:"notas"`
	Activo   bool            `json:"activo"`
	Saldo    decimal.Decimal `json:"saldo"`
}

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	cambiar := acceso.Modificar(h.db, acceso.Proveedores)
	r.Get("/api/proveedores", h.listar)
	r.With(cambiar).Post("/api/proveedores", h.crear)
	r.With(cambiar).Put("/api/proveedores/{id}", h.actualizar)
}

func proveedorDe(id uuid.UUID, m map[string]any) Proveedor {
	return Proveedor{
		ID:       id,
		Numero:   tienda.Entero(m, "numero"),
		Nombre:   tienda.Cadena(m, "nombre"),
		NIT:      tienda.Cadena(m, "nit"),
		Telefono: tienda.Cadena(m, "telefono"),
		Contacto: tienda.Cadena(m, "contacto"),
		Notas:    tienda.Cadena(m, "notas"),
		Activo:   tienda.Bool(m, "activo"),
	}
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	soloActivos := r.URL.Query().Get("activos") == "1"
	if !acceso.Permitido(r.Context(), h.db, s, acceso.Proveedores, false) && !soloActivos {
		plataforma.ErrorJSON(w, http.StatusForbidden, "no tiene permiso")
		return
	}
	docs, err := h.db.Donde(r.Context(), "proveedores", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	saldos, err := compras.SaldosPorProveedor(r.Context(), h.db, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]Proveedor, 0)
	for _, doc := range docs {
		p := proveedorDe(tienda.ID(doc), tienda.Datos(doc))
		if soloActivos && !p.Activo {
			continue
		}
		p.Saldo = saldos[p.ID]
		out = append(out, p)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Numero != out[j].Numero {
			return out[i].Numero < out[j].Numero
		}
		return out[i].Nombre < out[j].Nombre
	})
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
	body.ID = uuid.New()
	body.Nombre = nombre
	body.NIT = strings.TrimSpace(body.NIT)
	body.Telefono = strings.TrimSpace(body.Telefono)
	body.Contacto = strings.TrimSpace(body.Contacto)
	body.Notas = strings.TrimSpace(body.Notas)
	body.Activo = true

	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		consRef := h.db.Ref("consecutivos", s.CarniceriaID.String())
		cons, err := tienda.TxLeer(tx, consRef)
		if err != nil {
			return err
		}
		body.Numero = tienda.Entero(cons, "proveedorNumero") + 1
		if cons == nil {
			if err := tx.Set(consRef, map[string]any{"proveedorNumero": body.Numero}); err != nil {
				return err
			}
		} else if err := tx.Update(consRef, []firestore.Update{{Path: "proveedorNumero", Value: body.Numero}}); err != nil {
			return err
		}
		if err := tx.Set(h.db.Ref("proveedores", body.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"numero":       body.Numero,
			"nombre":       body.Nombre,
			"nit":          body.NIT,
			"telefono":     body.Telefono,
			"contacto":     body.Contacto,
			"notas":        body.Notas,
			"activo":       true,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadProveedor,
			auditoria.IDPtr(body.ID),
			fmt.Sprintf("%s creó el proveedor %s", auditoria.NombreActor(s), body.Nombre),
			nil,
			map[string]any{
				"numero":   body.Numero,
				"nombre":   body.Nombre,
				"nit":      body.NIT,
				"telefono": body.Telefono,
				"contacto": body.Contacto,
				"notas":    body.Notas,
				"activo":   body.Activo,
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

	var noEncontrado bool
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		m, err := tienda.TxLeer(tx, h.db.Ref("proveedores", id.String()))
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			noEncontrado = true
			return nil
		}
		prev := proveedorDe(id, m)
		body.ID = id
		body.Numero = prev.Numero
		body.Nombre = nombre
		body.NIT = strings.TrimSpace(body.NIT)
		body.Telefono = strings.TrimSpace(body.Telefono)
		body.Contacto = strings.TrimSpace(body.Contacto)
		body.Notas = strings.TrimSpace(body.Notas)
		if err := tx.Update(h.db.Ref("proveedores", id.String()), []firestore.Update{
			{Path: "nombre", Value: body.Nombre},
			{Path: "nit", Value: body.NIT},
			{Path: "telefono", Value: body.Telefono},
			{Path: "contacto", Value: body.Contacto},
			{Path: "notas", Value: body.Notas},
			{Path: "activo", Value: body.Activo},
		}); err != nil {
			return err
		}

		antes := map[string]any{
			"nombre":   prev.Nombre,
			"nit":      prev.NIT,
			"telefono": prev.Telefono,
			"contacto": prev.Contacto,
			"notas":    prev.Notas,
			"activo":   prev.Activo,
		}
		despues := map[string]any{
			"nombre":   body.Nombre,
			"nit":      body.NIT,
			"telefono": body.Telefono,
			"contacto": body.Contacto,
			"notas":    body.Notas,
			"activo":   body.Activo,
		}
		if ant, nvo, hay := auditoria.CamposCambiados(antes, despues); hay {
			actor := auditoria.NombreActor(s)
			resumen := fmt.Sprintf("%s modificó el proveedor %s", actor, body.Nombre)
			if len(nvo) == 1 {
				if _, ok := nvo["activo"]; ok {
					if body.Activo {
						resumen = fmt.Sprintf("%s activó al proveedor %s", actor, body.Nombre)
					} else {
						resumen = fmt.Sprintf("%s desactivó al proveedor %s", actor, body.Nombre)
					}
				}
			}
			ev := auditoria.DesdeSesion(s, auditoria.AccionModificar, auditoria.EntidadProveedor, auditoria.IDPtr(body.ID), resumen, ant, nvo)
			return h.aud.EnTx(ctx, tx, ev)
		}
		return nil
	})
	if noEncontrado {
		plataforma.ErrorJSON(w, http.StatusNotFound, "proveedor no encontrado")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, body)
}
