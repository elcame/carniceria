package sucursales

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
)

type Sucursal struct {
	ID               uuid.UUID `json:"id"`
	Nombre           string    `json:"nombre"`
	Direccion        string    `json:"direccion"`
	FormatoImpresion string    `json:"formatoImpresion"`
	Activa           bool      `json:"activa"`
}

type Handler struct {
	db       *tienda.Cliente
	sesiones *plataforma.GestorSesiones
	aud      *auditoria.Registrador
}

func NuevoHandler(db *tienda.Cliente, sesiones *plataforma.GestorSesiones, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, sesiones: sesiones, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/sucursales", h.listar)
	r.With(acceso.Modificar(h.db, acceso.Sucursales)).Post("/api/sucursales", h.crear)
	r.With(acceso.Modificar(h.db, acceso.Sucursales)).Put("/api/sucursales/{id}", h.actualizar)
	r.With(acceso.Modificar(h.db, acceso.Sucursales)).Delete("/api/sucursales/{id}", h.eliminar)
	r.Post("/api/sucursales/activa", h.activar)
}

func sucursalDe(id uuid.UUID, m map[string]any) Sucursal {
	formato := tienda.Cadena(m, "formatoImpresion")
	if formato == "" {
		formato = "ticket80"
	}
	return Sucursal{
		ID: id, Nombre: tienda.Cadena(m, "nombre"), Direccion: tienda.Cadena(m, "direccion"),
		FormatoImpresion: formato, Activa: tienda.Bool(m, "activa"),
	}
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
	docs, err := h.db.Donde(ctx, "sucursales", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		return nil, err
	}
	permitidas := map[uuid.UUID]bool{}
	if s.Rol != "dueno" {
		links, err := h.db.Donde(ctx, "usuarioSucursales", "usuarioId", s.UsuarioID.String())
		if err != nil {
			return nil, err
		}
		for _, link := range links {
			permitidas[tienda.UUID(tienda.Datos(link), "sucursalId")] = true
		}
	}
	type fila struct {
		s Sucursal
		t time.Time
	}
	var filas []fila
	for _, doc := range docs {
		id := tienda.ID(doc)
		if s.Rol != "dueno" && !permitidas[id] {
			continue
		}
		filas = append(filas, fila{s: sucursalDe(id, tienda.Datos(doc)), t: tienda.Fecha(tienda.Datos(doc), "creadaEn")})
	}
	sort.Slice(filas, func(i, j int) bool { return filas[i].t.Before(filas[j].t) })
	out := make([]Sucursal, 0, len(filas))
	for _, f := range filas {
		out = append(out, f.s)
	}
	return out, nil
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
	x := Sucursal{
		ID: uuid.New(), Nombre: strings.TrimSpace(body.Nombre), Direccion: strings.TrimSpace(body.Direccion),
		FormatoImpresion: "ticket80", Activa: true,
	}
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Set(h.db.Ref("sucursales", x.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(), "nombre": x.Nombre, "direccion": x.Direccion,
			"formatoImpresion": x.FormatoImpresion, "activa": true, "creadaEn": time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(s, auditoria.AccionCrear, auditoria.EntidadSucursal, auditoria.IDPtr(x.ID),
			fmt.Sprintf("%s creó la sucursal %s", auditoria.NombreActor(s), x.Nombre), nil,
			map[string]any{"nombre": x.Nombre, "direccion": x.Direccion, "formatoImpresion": x.FormatoImpresion, "activa": x.Activa})
		return h.aud.EnTx(ctx, tx, ev)
	})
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
	if strings.TrimSpace(body.Nombre) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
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
	var noEncontrada bool
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		m, err := tienda.TxLeer(tx, h.db.Ref("sucursales", id.String()))
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			noEncontrada = true
			return nil
		}
		prev := sucursalDe(id, m)
		x = Sucursal{ID: id, Nombre: strings.TrimSpace(body.Nombre), Direccion: strings.TrimSpace(body.Direccion), FormatoImpresion: formato, Activa: activa}
		if err := tx.Update(h.db.Ref("sucursales", id.String()), []firestore.Update{
			{Path: "nombre", Value: x.Nombre},
			{Path: "direccion", Value: x.Direccion},
			{Path: "formatoImpresion", Value: x.FormatoImpresion},
			{Path: "activa", Value: x.Activa},
		}); err != nil {
			return err
		}
		antes := map[string]any{"nombre": prev.Nombre, "direccion": prev.Direccion, "formatoImpresion": prev.FormatoImpresion, "activa": prev.Activa}
		despues := map[string]any{"nombre": x.Nombre, "direccion": x.Direccion, "formatoImpresion": x.FormatoImpresion, "activa": x.Activa}
		if ant, nvo, hay := auditoria.CamposCambiados(antes, despues); hay {
			actor := auditoria.NombreActor(s)
			resumen := fmt.Sprintf("%s modificó la sucursal %s", actor, x.Nombre)
			if len(nvo) == 1 {
				if _, ok := nvo["activa"]; ok {
					if x.Activa {
						resumen = fmt.Sprintf("%s activó la sucursal %s", actor, x.Nombre)
					} else {
						resumen = fmt.Sprintf("%s desactivó la sucursal %s", actor, x.Nombre)
					}
				}
			}
			ev := auditoria.DesdeSesion(s, auditoria.AccionModificar, auditoria.EntidadSucursal, auditoria.IDPtr(x.ID), resumen, ant, nvo)
			return h.aud.EnTx(ctx, tx, ev)
		}
		return nil
	})
	if noEncontrada {
		plataforma.ErrorJSON(w, http.StatusNotFound, "sucursal no encontrada")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, x)
}

func (h *Handler) eliminar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	actual, err := h.db.Leer(r.Context(), "sucursales", id.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if actual == nil || tienda.Cadena(actual, "carniceriaId") != s.CarniceriaID.String() {
		plataforma.ErrorJSON(w, http.StatusNotFound, "sucursal no encontrada")
		return
	}
	docs, err := h.db.Donde(r.Context(), "sucursales", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	usada, err := h.tieneUso(r.Context(), id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := puedeEliminar(len(docs), usada); err != nil {
		plataforma.ErrorJSON(w, http.StatusConflict, err.Error())
		return
	}
	nombre := tienda.Cadena(actual, "nombre")
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Delete(h.db.Ref("sucursales", id.String())); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionEliminar,
			auditoria.EntidadSucursal,
			auditoria.IDPtr(id),
			fmt.Sprintf("%s eliminó la sucursal %s", auditoria.NombreActor(s), nombre),
			map[string]any{"nombre": nombre, "direccion": tienda.Cadena(actual, "direccion"), "activa": tienda.Bool(actual, "activa")},
			nil,
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if s.SucursalActiva == id {
		siguiente, err := h.otraSucursal(r.Context(), s.CarniceriaID, id)
		if err == nil {
			s.SucursalActiva = siguiente
			_ = h.sesiones.Actualizar(r, s)
		}
	}
	plataforma.JSON(w, http.StatusOK, map[string]any{"ok": true, "sucursalActiva": s.SucursalActiva})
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

func PuedeUsarSucursal(ctx context.Context, db *tienda.Cliente, s plataforma.Sesion, sucursalID uuid.UUID) bool {
	m, err := db.Leer(ctx, "sucursales", sucursalID.String())
	if err != nil || m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() || !tienda.Bool(m, "activa") {
		return false
	}
	if s.Rol == "dueno" {
		return true
	}
	link, err := db.Leer(ctx, "usuarioSucursales", tienda.ClavePar(s.UsuarioID, sucursalID))
	return err == nil && link != nil
}
