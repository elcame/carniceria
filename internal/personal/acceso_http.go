package personal

import (
	"context"
	"encoding/json"
	"net/http"
	"sort"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
)

type seccionVista struct {
	ID        string `json:"id"`
	Entrar    bool   `json:"entrar"`
	Modificar bool   `json:"modificar"`
}

type rolAcceso struct {
	RolID     uuid.UUID      `json:"rolId"`
	Nombre    string         `json:"nombre"`
	Secciones []seccionVista `json:"secciones"`
}

func (h *Handler) miAcceso(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	plataforma.JSON(w, http.StatusOK, map[string]any{
		"secciones": h.seccionesDe(r, s),
	})
}

func (h *Handler) seccionesDe(r *http.Request, s plataforma.Sesion) []seccionVista {
	out := make([]seccionVista, 0, len(acceso.Catalogo))
	for _, id := range acceso.Catalogo {
		out = append(out, seccionVista{
			ID:        id,
			Entrar:    acceso.Permitido(r.Context(), h.db, s, id, false),
			Modificar: acceso.Permitido(r.Context(), h.db, s, id, true),
		})
	}
	return out
}

func (h *Handler) listarAccesoRoles(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "rolesPersonal", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	roles := make([]rolAcceso, 0)
	for _, doc := range docs {
		roles = append(roles, rolAcceso{
			RolID: tienda.ID(doc), Nombre: tienda.Cadena(tienda.Datos(doc), "nombre"),
		})
	}
	sort.Slice(roles, func(i, j int) bool { return roles[i].Nombre < roles[j].Nombre })
	type marca struct {
		entrar, modificar bool
	}
	porRol := map[uuid.UUID]map[string]marca{}
	for _, rol := range roles {
		secciones, err := h.db.Donde(r.Context(), "rolSecciones", "rolId", rol.RolID.String())
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		for _, doc := range secciones {
			m := tienda.Datos(doc)
			rolID := tienda.UUID(m, "rolId")
			seccion := tienda.Cadena(m, "seccion")
			if porRol[rolID] == nil {
				porRol[rolID] = map[string]marca{}
			}
			porRol[rolID][seccion] = marca{entrar: true, modificar: tienda.Bool(m, "puedeModificar")}
		}
	}
	for i := range roles {
		roles[i].Secciones = make([]seccionVista, 0, len(acceso.Catalogo))
		for _, id := range acceso.Catalogo {
			m := porRol[roles[i].RolID][id]
			roles[i].Secciones = append(roles[i].Secciones, seccionVista{
				ID: id, Entrar: m.entrar, Modificar: m.modificar,
			})
		}
	}
	plataforma.JSON(w, http.StatusOK, roles)
}

func (h *Handler) guardarSecciones(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Secciones []seccionVista `json:"secciones"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if err := h.validarRol(r, s.CarniceriaID, id); err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "rol no encontrado")
		return
	}
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		existentes, err := tienda.TxTodos(tx, h.db.Col("rolSecciones").Where("rolId", "==", id.String()))
		if err != nil {
			return err
		}
		for _, doc := range existentes {
			if err := tx.Delete(doc.Ref); err != nil {
				return err
			}
		}
		for _, sec := range body.Secciones {
			if !sec.Entrar && !sec.Modificar {
				continue
			}
			if !acceso.Valida(sec.ID) {
				return falloHTTP{http.StatusBadRequest, "sección inválida"}
			}
			entrar := sec.Entrar || sec.Modificar
			if err := tx.Set(h.db.Ref("rolSecciones", claveRolSeccion(id, sec.ID)), map[string]any{
				"rolId":          id.String(),
				"seccion":        sec.ID,
				"puedeModificar": entrar && sec.Modificar,
			}); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "1"})
}

func sembrarSecciones(tx *firestore.Transaction, db *tienda.Cliente, rolID uuid.UUID) error {
	for _, sec := range []string{acceso.Ventas, acceso.Inventario, acceso.Preparacion, acceso.Clientes, acceso.Resultado} {
		if err := tx.Set(db.Ref("rolSecciones", claveRolSeccion(rolID, sec)), map[string]any{
			"rolId":          rolID.String(),
			"seccion":        sec,
			"puedeModificar": true,
		}); err != nil {
			return err
		}
	}
	return nil
}
