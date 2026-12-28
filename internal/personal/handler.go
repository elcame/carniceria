package personal

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/archivos"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type Rol struct {
	ID          uuid.UUID `json:"id"`
	Nombre      string    `json:"nombre"`
	Descripcion string    `json:"descripcion"`
}

type Miembro struct {
	ID              uuid.UUID       `json:"id"`
	RolID           uuid.UUID       `json:"rolId"`
	RolNombre       string          `json:"rolNombre"`
	SucursalID      *uuid.UUID      `json:"sucursalId,omitempty"`
	SucursalNombre  string          `json:"sucursalNombre,omitempty"`
	Nombre          string          `json:"nombre"`
	Telefono        string          `json:"telefono"`
	Ganancia        decimal.Decimal `json:"ganancia"`
	FechaIngreso    *string         `json:"fechaIngreso,omitempty"`
	DiaPago         int             `json:"diaPago"`
	FrecuenciaPago  string          `json:"frecuenciaPago"`
	Activo          bool            `json:"activo"`
	UsuarioID       *uuid.UUID      `json:"usuarioId,omitempty"`
	Email           string          `json:"email,omitempty"`
	ProximoPago     *string         `json:"proximoPago,omitempty"`
	DiasParaPago    int             `json:"diasParaPago"`
	EstadoPago      string          `json:"estadoPago"`
	MontoSugerido   decimal.Decimal `json:"montoSugerido"`
	UltimoPago      *string         `json:"ultimoPago,omitempty"`
	PagadoMes       bool            `json:"pagadoMes"`
	EtiquetaProximo string          `json:"etiquetaProximo,omitempty"`
}

type Handler struct {
	db      *tienda.Cliente
	archivos *archivos.Almacen
	aud     *auditoria.Registrador
}

type falloHTTP struct {
	codigo int
	msg    string
}

func (f falloHTTP) Error() string { return f.msg }

func NuevoHandler(db *tienda.Cliente, archivos *archivos.Almacen, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, archivos: archivos, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Nomina)
	cambiar := acceso.Modificar(h.db, acceso.Nomina)
	r.Get("/api/acceso", h.miAcceso)
	r.With(ver).Get("/api/acceso/roles", h.listarAccesoRoles)
	r.With(ver).Get("/api/roles-personal", h.listarRoles)
	r.With(cambiar).Post("/api/roles-personal", h.crearRol)
	r.With(cambiar).Put("/api/roles-personal/{id}", h.actualizarRol)
	r.With(cambiar).Put("/api/roles-personal/{id}/secciones", h.guardarSecciones)
	r.With(cambiar).Delete("/api/roles-personal/{id}", h.eliminarRol)

	r.With(ver).Get("/api/personal", h.listarPersonal)
	r.With(cambiar).Post("/api/personal", h.crearPersonal)
	r.With(cambiar).Put("/api/personal/{id}", h.actualizarPersonal)
	r.With(cambiar).Post("/api/personal/{id}/cuenta", h.crearCuenta)
	h.montarPagos(r)
}

func responderTx(w http.ResponseWriter, err error) {
	var f falloHTTP
	if errors.As(err, &f) {
		plataforma.ErrorJSON(w, f.codigo, f.msg)
		return
	}
	plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
}

func claveRolSeccion(rolID uuid.UUID, seccion string) string {
	return rolID.String() + "_" + seccion
}

func parseDiaUTC(s string) (time.Time, bool) {
	if len(s) < 10 {
		return time.Time{}, false
	}
	t, err := time.Parse("2006-01-02", s[:10])
	if err != nil {
		return time.Time{}, false
	}
	return t, true
}

func (h *Handler) listarRoles(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "rolesPersonal", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]Rol, 0)
	for _, doc := range docs {
		m := tienda.Datos(doc)
		out = append(out, Rol{
			ID: tienda.ID(doc), Nombre: tienda.Cadena(m, "nombre"), Descripcion: tienda.Cadena(m, "descripcion"),
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Nombre < out[j].Nombre })
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearRol(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Nombre      string `json:"nombre"`
		Descripcion string `json:"descripcion"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre del rol requerido")
		return
	}
	x := Rol{ID: uuid.New(), Nombre: nombre, Descripcion: strings.TrimSpace(body.Descripcion)}
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		existentes, err := tienda.TxTodos(tx, h.db.Col("rolesPersonal").Where("carniceriaId", "==", s.CarniceriaID.String()))
		if err != nil {
			return err
		}
		for _, doc := range existentes {
			if strings.EqualFold(tienda.Cadena(tienda.Datos(doc), "nombre"), nombre) {
				return falloHTTP{http.StatusConflict, "ya existe un rol con ese nombre"}
			}
		}
		if err := tx.Set(h.db.Ref("rolesPersonal", x.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"nombre":       x.Nombre,
			"descripcion":  x.Descripcion,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		if err := sembrarSecciones(tx, h.db, x.ID); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadRolPersonal,
			auditoria.IDPtr(x.ID),
			fmt.Sprintf("%s creó el rol %s", auditoria.NombreActor(s), x.Nombre),
			nil,
			map[string]any{"nombre": x.Nombre, "descripcion": x.Descripcion},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, x)
}

func (h *Handler) actualizarRol(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Nombre      string `json:"nombre"`
		Descripcion string `json:"descripcion"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre del rol requerido")
		return
	}

	var x Rol
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		m, err := tienda.TxLeer(tx, h.db.Ref("rolesPersonal", id.String()))
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "rol no encontrado"}
		}
		existentes, err := tienda.TxTodos(tx, h.db.Col("rolesPersonal").Where("carniceriaId", "==", s.CarniceriaID.String()))
		if err != nil {
			return err
		}
		for _, doc := range existentes {
			if tienda.ID(doc) == id {
				continue
			}
			if strings.EqualFold(tienda.Cadena(tienda.Datos(doc), "nombre"), nombre) {
				return falloHTTP{http.StatusConflict, "ya existe un rol con ese nombre"}
			}
		}
		prev := Rol{ID: id, Nombre: tienda.Cadena(m, "nombre"), Descripcion: tienda.Cadena(m, "descripcion")}
		x = Rol{ID: id, Nombre: nombre, Descripcion: strings.TrimSpace(body.Descripcion)}
		if err := tx.Update(h.db.Ref("rolesPersonal", id.String()), []firestore.Update{
			{Path: "nombre", Value: x.Nombre},
			{Path: "descripcion", Value: x.Descripcion},
		}); err != nil {
			return err
		}
		antes := map[string]any{"nombre": prev.Nombre, "descripcion": prev.Descripcion}
		despues := map[string]any{"nombre": x.Nombre, "descripcion": x.Descripcion}
		if ant, nvo, hay := auditoria.CamposCambiados(antes, despues); hay {
			ev := auditoria.DesdeSesion(
				s,
				auditoria.AccionModificar,
				auditoria.EntidadRolPersonal,
				auditoria.IDPtr(x.ID),
				fmt.Sprintf("%s modificó el rol %s", auditoria.NombreActor(s), x.Nombre),
				ant,
				nvo,
			)
			return h.aud.EnTx(ctx, tx, ev)
		}
		return nil
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, x)
}

func (h *Handler) eliminarRol(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}

	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		m, err := tienda.TxLeer(tx, h.db.Ref("rolesPersonal", id.String()))
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "rol no encontrado"}
		}
		prev := Rol{ID: id, Nombre: tienda.Cadena(m, "nombre"), Descripcion: tienda.Cadena(m, "descripcion")}
		personas, err := tienda.TxTodos(tx, h.db.Col("personal").Where("rolId", "==", id.String()))
		if err != nil {
			return err
		}
		for _, doc := range personas {
			if tienda.Cadena(tienda.Datos(doc), "carniceriaId") == s.CarniceriaID.String() {
				return falloHTTP{http.StatusConflict, "no se puede borrar: hay personas con este rol"}
			}
		}
		secciones, err := tienda.TxTodos(tx, h.db.Col("rolSecciones").Where("rolId", "==", id.String()))
		if err != nil {
			return err
		}
		if err := tx.Delete(h.db.Ref("rolesPersonal", id.String())); err != nil {
			return err
		}
		for _, doc := range secciones {
			if err := tx.Delete(doc.Ref); err != nil {
				return err
			}
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionEliminar,
			auditoria.EntidadRolPersonal,
			auditoria.IDPtr(id),
			fmt.Sprintf("%s eliminó el rol %s", auditoria.NombreActor(s), prev.Nombre),
			map[string]any{"nombre": prev.Nombre, "descripcion": prev.Descripcion},
			nil,
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "1"})
}

func (h *Handler) listarPersonal(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "personal", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	roles, sucursales, usuarios, err := h.catalogosPersonal(r, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]Miembro, 0)
	hoy := time.Now()
	for _, doc := range docs {
		m, ok := miembroDe(tienda.ID(doc), tienda.Datos(doc), roles, sucursales, usuarios)
		if !ok {
			continue
		}
		if err := h.enriquecerPago(r, s.CarniceriaID, &m, hoy); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, m)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Nombre < out[j].Nombre })
	plataforma.JSON(w, http.StatusOK, out)
}

type personalBody struct {
	RolID          uuid.UUID  `json:"rolId"`
	SucursalID     *uuid.UUID `json:"sucursalId"`
	Nombre         string     `json:"nombre"`
	Telefono       string     `json:"telefono"`
	Ganancia       string     `json:"ganancia"`
	FechaIngreso   *string    `json:"fechaIngreso"`
	DiaPago        int        `json:"diaPago"`
	FrecuenciaPago string     `json:"frecuenciaPago"`
	Activo         *bool      `json:"activo"`
}

func (h *Handler) crearPersonal(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body personalBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	if err := h.validarRol(r, s.CarniceriaID, body.RolID); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if body.SucursalID != nil {
		if err := h.validarSucursal(r, s.CarniceriaID, *body.SucursalID); err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
	}
	ganancia, err := decimal.NewFromString(strings.TrimSpace(body.Ganancia))
	if err != nil {
		ganancia = decimal.Zero
	}
	frecuencia, dia, errPago := validarPago(body.FrecuenciaPago, body.DiaPago)
	if errPago != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, errPago.Error())
		return
	}
	fecha := fechaIngresoTexto(normalizarFecha(body.FechaIngreso))
	id := uuid.New()
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		rol, err := tienda.TxLeer(tx, h.db.Ref("rolesPersonal", body.RolID.String()))
		if err != nil {
			return err
		}
		var suc map[string]any
		if body.SucursalID != nil {
			suc, err = tienda.TxLeer(tx, h.db.Ref("sucursales", body.SucursalID.String()))
			if err != nil {
				return err
			}
		}
		doc := map[string]any{
			"carniceriaId":    s.CarniceriaID.String(),
			"rolId":           body.RolID.String(),
			"nombre":          nombre,
			"telefono":        strings.TrimSpace(body.Telefono),
			"ganancia":        tienda.Texto(ganancia),
			"fechaIngreso":    fecha,
			"diaPago":         dia,
			"frecuenciaPago":  frecuencia,
			"activo":          true,
			"documentoRuta":   "",
			"documentoNombre": "",
			"documentoTipo":   "",
			"creadoEn":        time.Now(),
		}
		if body.SucursalID != nil {
			doc["sucursalId"] = body.SucursalID.String()
		}
		if err := tx.Set(h.db.Ref("personal", id.String()), doc); err != nil {
			return err
		}
		rolNombre := tienda.Cadena(rol, "nombre")
		sucNombre := ""
		if suc != nil {
			sucNombre = tienda.Cadena(suc, "nombre")
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadPersonal,
			auditoria.IDPtr(id),
			fmt.Sprintf("%s registró a %s en nómina", auditoria.NombreActor(s), nombre),
			nil,
			map[string]any{
				"nombre":         nombre,
				"rol":            rolNombre,
				"sucursal":       sucNombre,
				"telefono":       strings.TrimSpace(body.Telefono),
				"ganancia":       ganancia.String(),
				"diaPago":        dia,
				"frecuenciaPago": frecuencia,
				"activo":         true,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	m, err := h.obtenerMiembro(r, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, m)
}

func (h *Handler) actualizarPersonal(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body personalBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	if err := h.validarRol(r, s.CarniceriaID, body.RolID); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if body.SucursalID != nil {
		if err := h.validarSucursal(r, s.CarniceriaID, *body.SucursalID); err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
	}
	ganancia, err := decimal.NewFromString(strings.TrimSpace(body.Ganancia))
	if err != nil {
		ganancia = decimal.Zero
	}
	frecuencia, dia, errPago := validarPago(body.FrecuenciaPago, body.DiaPago)
	if errPago != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, errPago.Error())
		return
	}
	fecha := fechaIngresoTexto(normalizarFecha(body.FechaIngreso))
	activo := true
	if body.Activo != nil {
		activo = *body.Activo
	}

	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		prevDoc, err := tienda.TxLeer(tx, h.db.Ref("personal", id.String()))
		if err != nil {
			return err
		}
		if prevDoc == nil || tienda.Cadena(prevDoc, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "persona no encontrada"}
		}
		roles, sucursales, usuarios, err := h.catalogosPersonalTx(tx, s.CarniceriaID)
		if err != nil {
			return err
		}
		prev, ok := miembroDe(id, prevDoc, roles, sucursales, usuarios)
		if !ok {
			return falloHTTP{http.StatusNotFound, "persona no encontrada"}
		}
		nuevoRol, err := tienda.TxLeer(tx, h.db.Ref("rolesPersonal", body.RolID.String()))
		if err != nil {
			return err
		}
		var nuevaSuc map[string]any
		if body.SucursalID != nil {
			nuevaSuc, err = tienda.TxLeer(tx, h.db.Ref("sucursales", body.SucursalID.String()))
			if err != nil {
				return err
			}
		}
		usuarioID := tienda.UUIDPtr(prevDoc, "usuarioId")
		var links []*firestore.DocumentSnapshot
		var usuario map[string]any
		if usuarioID != nil {
			usuario, err = tienda.TxLeer(tx, h.db.Ref("usuarios", usuarioID.String()))
			if err != nil {
				return err
			}
			links, err = tienda.TxTodos(tx, h.db.Col("usuarioSucursales").Where("usuarioId", "==", usuarioID.String()))
			if err != nil {
				return err
			}
		}

		doc := map[string]any{
			"carniceriaId":    s.CarniceriaID.String(),
			"rolId":           body.RolID.String(),
			"nombre":          nombre,
			"telefono":        strings.TrimSpace(body.Telefono),
			"ganancia":        tienda.Texto(ganancia),
			"fechaIngreso":    fecha,
			"diaPago":         dia,
			"frecuenciaPago":  frecuencia,
			"activo":          activo,
			"documentoRuta":   tienda.Cadena(prevDoc, "documentoRuta"),
			"documentoNombre": tienda.Cadena(prevDoc, "documentoNombre"),
			"documentoTipo":   tienda.Cadena(prevDoc, "documentoTipo"),
			"creadoEn":        prevDoc["creadoEn"],
		}
		if body.SucursalID != nil {
			doc["sucursalId"] = body.SucursalID.String()
		}
		if usuarioID != nil {
			doc["usuarioId"] = usuarioID.String()
		}
		if err := tx.Set(h.db.Ref("personal", id.String()), doc); err != nil {
			return err
		}

		nuevoRolNombre := tienda.Cadena(nuevoRol, "nombre")
		nuevaSucNombre := ""
		if nuevaSuc != nil {
			nuevaSucNombre = tienda.Cadena(nuevaSuc, "nombre")
		}
		prevFecha := ""
		if prev.FechaIngreso != nil {
			prevFecha = *prev.FechaIngreso
		}

		antes := map[string]any{
			"nombre":         prev.Nombre,
			"rol":            prev.RolNombre,
			"sucursal":       prev.SucursalNombre,
			"telefono":       prev.Telefono,
			"ganancia":       prev.Ganancia,
			"fechaIngreso":   prevFecha,
			"diaPago":        prev.DiaPago,
			"frecuenciaPago": prev.FrecuenciaPago,
			"activo":         prev.Activo,
		}
		despues := map[string]any{
			"nombre":         nombre,
			"rol":            nuevoRolNombre,
			"sucursal":       nuevaSucNombre,
			"telefono":       strings.TrimSpace(body.Telefono),
			"ganancia":       ganancia,
			"fechaIngreso":   fecha,
			"diaPago":        dia,
			"frecuenciaPago": frecuencia,
			"activo":         activo,
		}
		if err := h.escribirSyncCuenta(tx, usuarioID, usuario, links, nombre, body.SucursalID); err != nil {
			return err
		}
		if ant, nvo, hay := auditoria.CamposCambiados(antes, despues); hay {
			actor := auditoria.NombreActor(s)
			resumen := fmt.Sprintf("%s modificó a %s en nómina", actor, nombre)
			if len(nvo) == 1 {
				if _, ok := nvo["activo"]; ok {
					if activo {
						resumen = fmt.Sprintf("%s activó a %s en nómina", actor, nombre)
					} else {
						resumen = fmt.Sprintf("%s desactivó a %s en nómina", actor, nombre)
					}
				}
			}
			ev := auditoria.DesdeSesion(s, auditoria.AccionModificar, auditoria.EntidadPersonal, auditoria.IDPtr(id), resumen, ant, nvo)
			return h.aud.EnTx(ctx, tx, ev)
		}
		return nil
	})
	if err != nil {
		responderTx(w, err)
		return
	}

	m, err := h.obtenerMiembro(r, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, m)
}

func (h *Handler) enriquecerPago(r *http.Request, carniceriaID uuid.UUID, m *Miembro, hoy time.Time) error {
	m.MontoSugerido = montoSugerido(m.Ganancia, m.FrecuenciaPago)
	ultimo := h.ultimoPagoFecha(r, carniceriaID, m.ID)
	if ultimo != nil {
		u := ultimo.Format("2006-01-02")
		m.UltimoPago = &u
	}
	periodos, err := h.periodosPagados(r, carniceriaID, m.ID)
	if err != nil {
		return err
	}
	proxima, etiqueta := proximoPagoDesde(hoy, m.DiaPago, m.FrecuenciaPago, periodos)
	p := proxima.Format("2006-01-02")
	m.ProximoPago = &p
	m.EtiquetaProximo = etiqueta
	dias := diasEntre(hoy, proxima)
	m.DiasParaPago = dias
	switch {
	case dias > 0:
		m.EstadoPago = "faltan"
	case dias == 0:
		m.EstadoPago = "hoy"
	default:
		m.EstadoPago = "vencido"
		m.DiasParaPago = -dias
	}
	m.PagadoMes = mesPagado(hoy, m.DiaPago, m.FrecuenciaPago, periodos)
	return nil
}

func (h *Handler) validarRol(r *http.Request, carniceriaID, rolID uuid.UUID) error {
	m, err := h.db.Leer(r.Context(), "rolesPersonal", rolID.String())
	if err != nil || m == nil || tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return errors.New("rol inválido")
	}
	return nil
}

func (h *Handler) validarSucursal(r *http.Request, carniceriaID, sucursalID uuid.UUID) error {
	m, err := h.db.Leer(r.Context(), "sucursales", sucursalID.String())
	if err != nil || m == nil || tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return errors.New("sucursal inválida")
	}
	return nil
}

func (h *Handler) obtenerMiembro(r *http.Request, carniceriaID, id uuid.UUID) (Miembro, error) {
	m, err := h.db.Leer(r.Context(), "personal", id.String())
	if err != nil {
		return Miembro{}, err
	}
	if m == nil || tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return Miembro{}, errors.New("persona no encontrada")
	}
	roles, sucursales, usuarios, err := h.catalogosPersonal(r, carniceriaID)
	if err != nil {
		return Miembro{}, err
	}
	miembro, ok := miembroDe(id, m, roles, sucursales, usuarios)
	if !ok {
		return Miembro{}, errors.New("persona no encontrada")
	}
	if err := h.enriquecerPago(r, carniceriaID, &miembro, time.Now()); err != nil {
		return miembro, err
	}
	return miembro, nil
}

func (h *Handler) catalogosPersonal(r *http.Request, carniceriaID uuid.UUID) (map[uuid.UUID]string, map[uuid.UUID]string, map[uuid.UUID]string, error) {
	rolesDocs, err := h.db.Donde(r.Context(), "rolesPersonal", "carniceriaId", carniceriaID.String())
	if err != nil {
		return nil, nil, nil, err
	}
	sucDocs, err := h.db.Donde(r.Context(), "sucursales", "carniceriaId", carniceriaID.String())
	if err != nil {
		return nil, nil, nil, err
	}
	usuDocs, err := h.db.Donde(r.Context(), "usuarios", "carniceriaId", carniceriaID.String())
	if err != nil {
		return nil, nil, nil, err
	}
	return mapasNombres(rolesDocs), mapasNombres(sucDocs), mapasEmails(usuDocs), nil
}

func (h *Handler) catalogosPersonalTx(tx *firestore.Transaction, carniceriaID uuid.UUID) (map[uuid.UUID]string, map[uuid.UUID]string, map[uuid.UUID]string, error) {
	rolesDocs, err := tienda.TxTodos(tx, h.db.Col("rolesPersonal").Where("carniceriaId", "==", carniceriaID.String()))
	if err != nil {
		return nil, nil, nil, err
	}
	sucDocs, err := tienda.TxTodos(tx, h.db.Col("sucursales").Where("carniceriaId", "==", carniceriaID.String()))
	if err != nil {
		return nil, nil, nil, err
	}
	usuDocs, err := tienda.TxTodos(tx, h.db.Col("usuarios").Where("carniceriaId", "==", carniceriaID.String()))
	if err != nil {
		return nil, nil, nil, err
	}
	return mapasNombres(rolesDocs), mapasNombres(sucDocs), mapasEmails(usuDocs), nil
}

func mapasNombres(docs []*firestore.DocumentSnapshot) map[uuid.UUID]string {
	out := make(map[uuid.UUID]string, len(docs))
	for _, doc := range docs {
		out[tienda.ID(doc)] = tienda.Cadena(tienda.Datos(doc), "nombre")
	}
	return out
}

func mapasEmails(docs []*firestore.DocumentSnapshot) map[uuid.UUID]string {
	out := make(map[uuid.UUID]string, len(docs))
	for _, doc := range docs {
		out[tienda.ID(doc)] = tienda.Cadena(tienda.Datos(doc), "email")
	}
	return out
}

func miembroDe(id uuid.UUID, m map[string]any, roles, sucursales, usuarios map[uuid.UUID]string) (Miembro, bool) {
	rolID := tienda.UUID(m, "rolId")
	rolNombre, ok := roles[rolID]
	if !ok {
		return Miembro{}, false
	}
	miembro := Miembro{
		ID:             id,
		RolID:          rolID,
		RolNombre:      rolNombre,
		Nombre:         tienda.Cadena(m, "nombre"),
		Telefono:       tienda.Cadena(m, "telefono"),
		Ganancia:       tienda.Dinero(m, "ganancia"),
		DiaPago:        tienda.Entero(m, "diaPago"),
		FrecuenciaPago: tienda.Cadena(m, "frecuenciaPago"),
		Activo:         tienda.Bool(m, "activo"),
	}
	if sucID := tienda.UUIDPtr(m, "sucursalId"); sucID != nil {
		miembro.SucursalID = sucID
		miembro.SucursalNombre = sucursales[*sucID]
	}
	if fecha := tienda.Dia(m, "fechaIngreso"); fecha != "" {
		f := fecha
		miembro.FechaIngreso = &f
	}
	if usuarioID := tienda.UUIDPtr(m, "usuarioId"); usuarioID != nil {
		miembro.UsuarioID = usuarioID
		miembro.Email = usuarios[*usuarioID]
	}
	return miembro, true
}

func fechaIngresoTexto(v any) string {
	s, _ := v.(string)
	return s
}

func validarPago(frecuencia string, dia int) (string, int, error) {
	f := strings.ToLower(strings.TrimSpace(frecuencia))
	if f == "" {
		f = "mensual"
	}
	if f != "mensual" && f != "quincenal" {
		return "", 0, errors.New("frecuencia debe ser mensual o quincenal")
	}
	max := 31
	if f == "quincenal" {
		max = 15
	}
	if dia < 1 || dia > max {
		if f == "quincenal" {
			return "", 0, errors.New("para pago quincenal elija un día entre 1 y 15")
		}
		return "", 0, errors.New("para pago mensual elija un día entre 1 y 31")
	}
	return f, dia, nil
}

func normalizarFecha(f *string) any {
	if f == nil {
		return nil
	}
	v := strings.TrimSpace(*f)
	if v == "" {
		return nil
	}
	if len(v) >= 10 {
		return v[:10]
	}
	return v
}

func validarArchivo(nombre, contentType string) (tipo string, ext string, err error) {
	lower := strings.ToLower(nombre)
	switch {
	case strings.HasSuffix(lower, ".pdf"):
		return "pdf", ".pdf", nil
	case strings.HasSuffix(lower, ".png"):
		return "image", ".png", nil
	case strings.HasSuffix(lower, ".jpg"), strings.HasSuffix(lower, ".jpeg"):
		return "image", ".jpg", nil
	case strings.HasSuffix(lower, ".webp"):
		return "image", ".webp", nil
	}
	ct := strings.ToLower(contentType)
	if strings.Contains(ct, "pdf") {
		return "pdf", ".pdf", nil
	}
	if strings.HasPrefix(ct, "image/") {
		return "image", ".jpg", nil
	}
	return "", "", errors.New("solo se permiten imágenes (jpg, png, webp) o PDF")
}
