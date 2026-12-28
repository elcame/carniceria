package inventario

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
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/sucursales"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type Producto struct {
	ID          uuid.UUID       `json:"id"`
	Numero      int             `json:"numero"`
	Nombre      string          `json:"nombre"`
	Categoria   string          `json:"categoria"`
	Unidad      string          `json:"unidad"`
	PrecioVenta decimal.Decimal `json:"precioVenta"`
	Activo      bool            `json:"activo"`
	Uso         string          `json:"uso"`
}

type Existencia struct {
	ProductoID    uuid.UUID        `json:"productoId"`
	Numero        int              `json:"numero"`
	Nombre        string           `json:"nombre"`
	Categoria     string           `json:"categoria"`
	Unidad        string           `json:"unidad"`
	Uso           string           `json:"uso"`
	PrecioVenta   decimal.Decimal  `json:"precioVenta"`
	Cantidad      decimal.Decimal  `json:"cantidad"`
	CostoPromedio *decimal.Decimal `json:"costoPromedio,omitempty"`
}

type Entrada struct {
	ID              uuid.UUID       `json:"id"`
	SucursalID      uuid.UUID       `json:"sucursalId"`
	ProductoID      uuid.UUID       `json:"productoId"`
	ProductoNombre  string          `json:"productoNombre"`
	ProveedorID     *uuid.UUID      `json:"proveedorId,omitempty"`
	ProveedorNombre string          `json:"proveedorNombre,omitempty"`
	Cantidad        decimal.Decimal `json:"cantidad"`
	CostoUnitario   decimal.Decimal `json:"costoUnitario"`
	Monto           decimal.Decimal `json:"monto"`
	Nota            string          `json:"nota"`
	CreadaEn        string          `json:"creadaEn"`
}

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

type errorHTTP struct {
	codigo  int
	mensaje string
}

func (e errorHTTP) Error() string { return e.mensaje }

func CodigoHTTP(err error) (int, string, bool) {
	var eh errorHTTP
	if errors.As(err, &eh) {
		return eh.codigo, eh.mensaje, true
	}
	return 0, "", false
}

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Inventario)
	cambiar := acceso.Modificar(h.db, acceso.Inventario)
	r.With(ver).Get("/api/productos", h.listarProductos)
	r.With(cambiar).Post("/api/productos", h.crearProducto)
	r.With(cambiar).Put("/api/productos/{id}", h.actualizarProducto)
	r.With(cambiar).Delete("/api/productos/{id}", h.eliminarProducto)
	r.With(ver).Get("/api/existencias", h.listarExistencias)
	r.With(cambiar).Post("/api/entradas", h.crearEntrada)
	r.With(cambiar).Get("/api/entradas/resumen", h.resumenEntradas)
	r.With(cambiar).Get("/api/entradas", h.listarEntradas)
}

func productoDe(id uuid.UUID, m map[string]any) Producto {
	return Producto{
		ID:          id,
		Numero:      tienda.Entero(m, "numero"),
		Nombre:      tienda.Cadena(m, "nombre"),
		Categoria:   tienda.Cadena(m, "categoria"),
		Unidad:      tienda.Cadena(m, "unidad"),
		PrecioVenta: tienda.Dinero(m, "precioVenta"),
		Activo:      tienda.Bool(m, "activo"),
		Uso:         tienda.Cadena(m, "uso"),
	}
}

func (h *Handler) responderError(w http.ResponseWriter, err error) {
	var eh errorHTTP
	if errors.As(err, &eh) {
		plataforma.ErrorJSON(w, eh.codigo, eh.mensaje)
		return
	}
	plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
}

func (h *Handler) listarProductos(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "productos", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	var out []Producto
	for _, doc := range docs {
		out = append(out, productoDe(tienda.ID(doc), tienda.Datos(doc)))
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Numero != out[j].Numero {
			return out[i].Numero < out[j].Numero
		}
		return out[i].Nombre < out[j].Nombre
	})
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearProducto(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Nombre      string          `json:"nombre"`
		Categoria   string          `json:"categoria"`
		Unidad      string          `json:"unidad"`
		PrecioVenta decimal.Decimal `json:"precioVenta"`
		Uso         string          `json:"uso"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if body.Uso == "" {
		body.Uso = "terminado"
	}
	if err := validarProducto(body.Nombre, body.Categoria, body.Unidad, body.PrecioVenta); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := validarUso(body.Uso); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}

	var p Producto
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		consRef := h.db.Ref("consecutivos", s.CarniceriaID.String())
		cons, err := tienda.TxLeer(tx, consRef)
		if err != nil {
			return err
		}
		numero := tienda.Entero(cons, "productoNumero") + 1
		p = Producto{
			ID:          uuid.New(),
			Numero:      numero,
			Nombre:      strings.TrimSpace(body.Nombre),
			Categoria:   body.Categoria,
			Unidad:      body.Unidad,
			PrecioVenta: body.PrecioVenta,
			Activo:      true,
			Uso:         body.Uso,
		}
		if cons == nil {
			if err := tx.Set(consRef, map[string]any{
				"productoNumero":  numero,
				"proveedorNumero": 0,
				"ultimo":          int64(0),
			}); err != nil {
				return err
			}
		} else if err := tx.Update(consRef, []firestore.Update{
			{Path: "productoNumero", Value: numero},
		}); err != nil {
			return err
		}
		if err := tx.Set(h.db.Ref("productos", p.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"numero":       p.Numero,
			"nombre":       p.Nombre,
			"categoria":    p.Categoria,
			"unidad":       p.Unidad,
			"precioVenta":  tienda.Texto(p.PrecioVenta),
			"activo":       p.Activo,
			"uso":          p.Uso,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadProducto,
			auditoria.IDPtr(p.ID),
			fmt.Sprintf("%s creó el producto %s (%s)", auditoria.NombreActor(s), p.Nombre, auditoria.FormatearPesos(p.PrecioVenta)),
			nil,
			map[string]any{
				"numero":      p.Numero,
				"nombre":      p.Nombre,
				"categoria":   p.Categoria,
				"unidad":      p.Unidad,
				"precioVenta": p.PrecioVenta.String(),
				"activo":      p.Activo,
				"uso":         etiquetaUso(p.Uso),
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		h.responderError(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, p)
}

func (h *Handler) actualizarProducto(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Nombre      string          `json:"nombre"`
		Categoria   string          `json:"categoria"`
		Unidad      string          `json:"unidad"`
		PrecioVenta decimal.Decimal `json:"precioVenta"`
		Activo      *bool           `json:"activo"`
		Uso         string          `json:"uso"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if err := validarProducto(body.Nombre, body.Categoria, body.Unidad, body.PrecioVenta); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	activo := true
	if body.Activo != nil {
		activo = *body.Activo
	}
	if body.Uso != "" {
		if err := validarUso(body.Uso); err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
	}

	var p Producto
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		ref := h.db.Ref("productos", id.String())
		m, err := tienda.TxLeer(tx, ref)
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			return errorHTTP{http.StatusNotFound, "producto no encontrado"}
		}
		prev := productoDe(id, m)
		uso := prev.Uso
		if body.Uso != "" {
			uso = body.Uso
		}
		p = Producto{
			ID:          id,
			Numero:      prev.Numero,
			Nombre:      strings.TrimSpace(body.Nombre),
			Categoria:   body.Categoria,
			Unidad:      body.Unidad,
			PrecioVenta: body.PrecioVenta,
			Activo:      activo,
			Uso:         uso,
		}
		if err := tx.Update(ref, []firestore.Update{
			{Path: "nombre", Value: p.Nombre},
			{Path: "categoria", Value: p.Categoria},
			{Path: "unidad", Value: p.Unidad},
			{Path: "precioVenta", Value: tienda.Texto(p.PrecioVenta)},
			{Path: "activo", Value: p.Activo},
			{Path: "uso", Value: p.Uso},
		}); err != nil {
			return err
		}

		antes := map[string]any{
			"nombre":      prev.Nombre,
			"categoria":   prev.Categoria,
			"unidad":      prev.Unidad,
			"precioVenta": prev.PrecioVenta,
			"activo":      prev.Activo,
			"uso":         etiquetaUso(prev.Uso),
		}
		despues := map[string]any{
			"nombre":      p.Nombre,
			"categoria":   p.Categoria,
			"unidad":      p.Unidad,
			"precioVenta": p.PrecioVenta,
			"activo":      p.Activo,
			"uso":         etiquetaUso(p.Uso),
		}
		if ant, nvo, hay := auditoria.CamposCambiados(antes, despues); hay {
			actor := auditoria.NombreActor(s)
			resumen := fmt.Sprintf("%s modificó el producto %s", actor, p.Nombre)
			if len(nvo) == 1 {
				if _, ok := nvo["precioVenta"]; ok {
					resumen = fmt.Sprintf("%s cambió el precio de %s de %s a %s",
						actor, p.Nombre, auditoria.FormatearPesos(prev.PrecioVenta), auditoria.FormatearPesos(p.PrecioVenta))
				} else if _, ok := nvo["activo"]; ok {
					if p.Activo {
						resumen = fmt.Sprintf("%s activó el producto %s", actor, p.Nombre)
					} else {
						resumen = fmt.Sprintf("%s desactivó el producto %s", actor, p.Nombre)
					}
				}
			}
			ev := auditoria.DesdeSesion(s, auditoria.AccionModificar, auditoria.EntidadProducto, auditoria.IDPtr(p.ID), resumen, ant, nvo)
			return h.aud.EnTx(ctx, tx, ev)
		}
		return nil
	})
	if err != nil {
		h.responderError(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, p)
}

func (h *Handler) eliminarProducto(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		ref := h.db.Ref("productos", id.String())
		m, err := tienda.TxLeer(tx, ref)
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() || !tienda.Bool(m, "activo") {
			return errorHTTP{http.StatusNotFound, "producto no encontrado"}
		}
		nombre := tienda.Cadena(m, "nombre")
		if err := tx.Update(ref, []firestore.Update{
			{Path: "activo", Value: false},
		}); err != nil {
			return err
		}
		actor := auditoria.NombreActor(s)
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionEliminar,
			auditoria.EntidadProducto,
			auditoria.IDPtr(id),
			fmt.Sprintf("%s eliminó el producto %s del inventario", actor, nombre),
			map[string]any{"activo": true, "nombre": nombre},
			map[string]any{"activo": false, "nombre": nombre},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		h.responderError(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) listarExistencias(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	sucursalID := s.SucursalActiva
	if q := r.URL.Query().Get("sucursalId"); q != "" {
		id, err := uuid.Parse(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "sucursal inválida")
			return
		}
		sucursalID = id
	}
	if !sucursales.PuedeUsarSucursal(r.Context(), h.db, s, sucursalID) {
		plataforma.ErrorJSON(w, http.StatusForbidden, "sucursal no permitida")
		return
	}
	prodDocs, err := h.db.Donde(r.Context(), "productos", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	exDocs, err := h.db.Donde(r.Context(), "existencias", "sucursalId", sucursalID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	existencias := map[uuid.UUID]map[string]any{}
	for _, doc := range exDocs {
		m := tienda.Datos(doc)
		existencias[tienda.UUID(m, "productoId")] = m
	}
	verCosto := acceso.Permitido(r.Context(), h.db, s, acceso.Inventario, true)
	var out []Existencia
	for _, doc := range prodDocs {
		m := tienda.Datos(doc)
		if !tienda.Bool(m, "activo") {
			continue
		}
		p := productoDe(tienda.ID(doc), m)
		x := Existencia{
			ProductoID:  p.ID,
			Numero:      p.Numero,
			Nombre:      p.Nombre,
			Categoria:   p.Categoria,
			Unidad:      p.Unidad,
			Uso:         p.Uso,
			PrecioVenta: p.PrecioVenta,
			Cantidad:    decimal.Zero,
		}
		costo := decimal.Zero
		if em, ok := existencias[p.ID]; ok {
			x.Cantidad = tienda.Dinero(em, "cantidad")
			costo = tienda.Dinero(em, "costoPromedio")
		}
		if verCosto {
			c := costo
			x.CostoPromedio = &c
		}
		out = append(out, x)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Numero != out[j].Numero {
			return out[i].Numero < out[j].Numero
		}
		return out[i].Nombre < out[j].Nombre
	})
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearEntrada(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		SucursalID    uuid.UUID       `json:"sucursalId"`
		ProductoID    uuid.UUID       `json:"productoId"`
		ProveedorID   *uuid.UUID      `json:"proveedorId"`
		Cantidad      decimal.Decimal `json:"cantidad"`
		CostoUnitario decimal.Decimal `json:"costoUnitario"`
		Nota          string          `json:"nota"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if body.Cantidad.LessThanOrEqual(decimal.Zero) || body.CostoUnitario.IsNegative() {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "cantidad y costo inválidos")
		return
	}
	if !sucursales.PuedeUsarSucursal(r.Context(), h.db, s, body.SucursalID) {
		plataforma.ErrorJSON(w, http.StatusForbidden, "sucursal no permitida")
		return
	}

	var e Entrada
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		res, err := AplicarIngreso(ctx, tx, h.db, s.CarniceriaID, s.UsuarioID, LineaIngreso{
			SucursalID:    body.SucursalID,
			ProductoID:    body.ProductoID,
			ProveedorID:   body.ProveedorID,
			Cantidad:      body.Cantidad,
			CostoUnitario: body.CostoUnitario,
			Nota:          strings.TrimSpace(body.Nota),
		})
		if err != nil {
			return err
		}
		e = res.Entrada
		e.ProductoNombre = res.ProdNombre
		e.ProveedorNombre = res.ProvNombre

		ev := auditoria.Evento{
			CarniceriaID: s.CarniceriaID,
			SucursalID:   auditoria.IDPtr(body.SucursalID),
			UsuarioID:    s.UsuarioID,
			Rol:          s.Rol,
			Accion:       auditoria.AccionCrear,
			Entidad:      auditoria.EntidadEntrada,
			EntidadID:    auditoria.IDPtr(e.ID),
			Resumen: fmt.Sprintf("%s ingresó %s %s de %s",
				auditoria.NombreActor(s), auditoria.FormatearCantidad(body.Cantidad), res.ProdUnidad, res.ProdNombre),
			Anterior: map[string]any{
				"stock":         res.CantActual.String(),
				"costoPromedio": res.CostoActual.String(),
			},
			Nuevo: map[string]any{
				"producto":      res.ProdNombre,
				"unidad":        res.ProdUnidad,
				"cantidad":      body.Cantidad.String(),
				"costoUnitario": body.CostoUnitario.String(),
				"proveedor":     res.ProvNombre,
				"nota":          e.Nota,
				"stock":         res.NuevaCant.String(),
				"costoPromedio": res.NuevoCosto.String(),
				"lineas": []map[string]any{
					{
						"producto":      res.ProdNombre,
						"unidad":        res.ProdUnidad,
						"cantidad":      body.Cantidad.String(),
						"stockAnterior": res.CantActual.String(),
						"stockNuevo":    res.NuevaCant.String(),
					},
				},
			},
		}
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		h.responderError(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, e)
}

func (h *Handler) listarEntradas(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	q := r.URL.Query()

	var filtroProveedor *uuid.UUID
	if pid := q.Get("proveedorId"); pid != "" {
		id, err := uuid.Parse(pid)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "proveedor inválido")
			return
		}
		filtroProveedor = &id
	}

	limite := 100
	var desde, hasta time.Time
	filtrarMes := false
	if q.Get("año") != "" || q.Get("mes") != "" {
		año, mes, err := ParseAñoMes(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
		desde, hasta, err = RangoMes(año, mes)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
		filtrarMes = true
		limite = 500
	}

	docs, err := h.db.Donde(r.Context(), "entradas", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	type fila struct {
		e Entrada
		t time.Time
	}
	var filas []fila
	nombresProd := map[uuid.UUID]string{}
	existeProd := map[uuid.UUID]bool{}
	nombresProv := map[uuid.UUID]string{}
	existeProv := map[uuid.UUID]bool{}

	for _, doc := range docs {
		m := tienda.Datos(doc)
		creada := tienda.Fecha(m, "creadaEn")
		if filtrarMes && (creada.Before(desde) || !creada.Before(hasta)) {
			continue
		}
		provID := tienda.UUIDPtr(m, "proveedorId")
		if filtroProveedor != nil && (provID == nil || *provID != *filtroProveedor) {
			continue
		}
		prodID := tienda.UUID(m, "productoId")
		nombreProd, ok, err := h.nombreDoc(r.Context(), "productos", prodID, nombresProd, existeProd)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if !ok {
			continue
		}
		nombreProv := ""
		if provID != nil {
			n, _, err := h.nombreDoc(r.Context(), "proveedores", *provID, nombresProv, existeProv)
			if err != nil {
				plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
				return
			}
			nombreProv = n
		}
		e := Entrada{
			ID:              tienda.ID(doc),
			SucursalID:      tienda.UUID(m, "sucursalId"),
			ProductoID:      prodID,
			ProductoNombre:  nombreProd,
			ProveedorID:     provID,
			ProveedorNombre: nombreProv,
			Cantidad:        tienda.Dinero(m, "cantidad"),
			CostoUnitario:   tienda.Dinero(m, "costoUnitario"),
			Nota:            tienda.Cadena(m, "nota"),
			CreadaEn:        tienda.RFC3339(creada),
		}
		e.Monto = e.Cantidad.Mul(e.CostoUnitario)
		filas = append(filas, fila{e: e, t: creada})
	}
	sort.Slice(filas, func(i, j int) bool {
		if !filas[i].t.Equal(filas[j].t) {
			return filas[i].t.After(filas[j].t)
		}
		return filas[i].e.ID.String() > filas[j].e.ID.String()
	})
	if len(filas) > limite {
		filas = filas[:limite]
	}
	out := make([]Entrada, 0, len(filas))
	for _, f := range filas {
		out = append(out, f.e)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) nombreDoc(ctx context.Context, col string, id uuid.UUID, nombres map[uuid.UUID]string, existe map[uuid.UUID]bool) (string, bool, error) {
	if visto, ok := existe[id]; ok {
		return nombres[id], visto, nil
	}
	m, err := h.db.Leer(ctx, col, id.String())
	if err != nil {
		return "", false, err
	}
	if m == nil {
		existe[id] = false
		return "", false, nil
	}
	existe[id] = true
	nombres[id] = tienda.Cadena(m, "nombre")
	return nombres[id], true, nil
}

func etiquetaUso(uso string) string {
	if uso == "preparacion" {
		return "Preparación"
	}
	return "Terminado"
}

func validarUso(uso string) error {
	switch uso {
	case "terminado", "preparacion":
		return nil
	default:
		return errors.New("uso inválido")
	}
}

func validarProducto(nombre, categoria, unidad string, precio decimal.Decimal) error {
	if strings.TrimSpace(nombre) == "" {
		return errors.New("nombre requerido")
	}
	switch categoria {
	case "res", "cerdo", "pollo", "embutido", "preparado", "otro":
	default:
		return errors.New("categoría inválida")
	}
	if unidad != "kg" && unidad != "unidad" {
		return errors.New("unidad inválida")
	}
	if precio.IsNegative() {
		return errors.New("precio inválido")
	}
	return nil
}
