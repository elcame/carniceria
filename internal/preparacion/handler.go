package preparacion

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
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type InsumoReq struct {
	ProductoID uuid.UUID       `json:"productoId"`
	Peso       decimal.Decimal `json:"peso"`
}

type ResultadoReq struct {
	ProductoID       *uuid.UUID      `json:"productoId"`
	Nombre           string          `json:"nombre"`
	Precio           decimal.Decimal `json:"precio"`
	Peso             decimal.Decimal `json:"peso"`
	ActualizarPrecio *bool           `json:"actualizarPrecio"`
}

type CrearReq struct {
	Insumos               []InsumoReq     `json:"insumos"`
	Resultados            []ResultadoReq  `json:"resultados"`
	ProductoResultadoID   *uuid.UUID      `json:"productoResultadoId"`
	NuevoProductoNombre   string          `json:"nuevoProductoNombre"`
	NuevoProductoPrecio   decimal.Decimal `json:"nuevoProductoPrecio"`
	PesoResultado         decimal.Decimal `json:"pesoResultado"`
	ActualizarPrecioVenta *bool           `json:"actualizarPrecioVenta"`
	PrecioVenta           decimal.Decimal `json:"precioVenta"`
}

func (req CrearReq) resultadosEfectivos() []ResultadoReq {
	if len(req.Resultados) > 0 {
		return req.Resultados
	}
	r := ResultadoReq{
		ProductoID:       req.ProductoResultadoID,
		Nombre:           req.NuevoProductoNombre,
		Precio:           req.NuevoProductoPrecio,
		Peso:             req.PesoResultado,
		ActualizarPrecio: req.ActualizarPrecioVenta,
	}
	if req.ActualizarPrecioVenta != nil && *req.ActualizarPrecioVenta {
		r.Precio = req.PrecioVenta
	}
	if r.ProductoID == nil && strings.TrimSpace(r.Nombre) == "" && !r.Peso.GreaterThan(decimal.Zero) {
		return nil
	}
	return []ResultadoReq{r}
}

type Vista struct {
	ID                  uuid.UUID        `json:"id"`
	ProductoResultadoID uuid.UUID        `json:"productoResultadoId"`
	InsumoNombre        string           `json:"insumoNombre"`
	ProductoNombre      string           `json:"productoNombre"`
	PesoResultado       decimal.Decimal  `json:"pesoResultado"`
	MermaKg             decimal.Decimal  `json:"mermaKg"`
	CostoSugerido       *decimal.Decimal `json:"costoSugerido,omitempty"`
	PrecioVentaAplicado decimal.Decimal  `json:"precioVentaAplicado"`
	CreadaEn            string           `json:"creadaEn"`
}

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Preparacion)
	cambiar := acceso.Modificar(h.db, acceso.Preparacion)
	r.With(ver).Get("/api/preparaciones", h.listar)
	r.With(cambiar).Post("/api/preparaciones", h.crear)
	r.With(ver).Get("/api/preparaciones/{id}", h.detalle)
	r.With(cambiar).Put("/api/preparaciones/{id}", h.actualizar)
	r.With(cambiar).Delete("/api/preparaciones/{id}", h.eliminar)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "preparaciones", "sucursalId", s.SucursalActiva.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	type fila struct {
		id uuid.UUID
		m  map[string]any
		t  time.Time
	}
	nombres := map[uuid.UUID]string{}
	existeProd := map[uuid.UUID]bool{}
	cargarNombre := func(id uuid.UUID) (string, bool, error) {
		if visto, ok := existeProd[id]; ok {
			return nombres[id], visto, nil
		}
		pm, err := h.db.Leer(r.Context(), "productos", id.String())
		if err != nil {
			return "", false, err
		}
		if pm == nil {
			existeProd[id] = false
			return "", false, nil
		}
		existeProd[id] = true
		nombres[id] = tienda.Cadena(pm, "nombre")
		return nombres[id], true, nil
	}

	filas := make([]fila, 0, len(docs))
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			continue
		}
		_, ok, err := cargarNombre(tienda.UUID(m, "productoResultadoId"))
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if !ok {
			continue
		}
		filas = append(filas, fila{id: tienda.ID(doc), m: m, t: tienda.Fecha(m, "creadaEn")})
	}
	sort.Slice(filas, func(i, j int) bool { return filas[i].t.After(filas[j].t) })
	if len(filas) > 100 {
		filas = filas[:100]
	}

	verCosto := acceso.Permitido(r.Context(), h.db, s, acceso.Inventario, true)
	out := make([]Vista, 0, len(filas))
	for _, f := range filas {
		prodID := tienda.UUID(f.m, "productoResultadoId")
		prodNombre, _, err := cargarNombre(prodID)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		insumoNombre, err := textoLineas(tienda.Mapas(f.m["insumos"]), cargarNombre)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		productoNombre, err := textoLineas(tienda.Mapas(f.m["resultados"]), cargarNombre)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if productoNombre == "" {
			productoNombre = prodNombre
		}
		v := Vista{
			ID:                  f.id,
			ProductoResultadoID: prodID,
			InsumoNombre:        insumoNombre,
			ProductoNombre:      productoNombre,
			PesoResultado:       tienda.Dinero(f.m, "pesoResultado"),
			MermaKg:             tienda.Dinero(f.m, "mermaKg"),
			PrecioVentaAplicado: tienda.Dinero(f.m, "precioVentaAplicado"),
			CreadaEn:            textoFecha(f.m, "creadaEn"),
		}
		if verCosto {
			costo := tienda.Dinero(f.m, "costoSugerido")
			v.CostoSugerido = &costo
		}
		out = append(out, v)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	h.guardar(w, r, uuid.Nil)
}

func (h *Handler) actualizar(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	h.guardar(w, r, id)
}

func (h *Handler) guardar(w http.ResponseWriter, r *http.Request, prepID uuid.UUID) {
	s, _ := plataforma.SesionDe(r.Context())
	var req CrearReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if len(req.Insumos) == 0 {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "agregue al menos un insumo")
		return
	}

	editando := prepID != uuid.Nil
	var v Vista
	var sugerido decimal.Decimal
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		lecturas, err := h.leerParaGuardar(tx, s, req, prepID, editando)
		if err != nil {
			return err
		}

		if editando {
			if err := revertirStock(lecturas); err != nil {
				return err
			}
		}

		type insumoOK struct {
			ProductoID    uuid.UUID
			Nombre        string
			Unidad        string
			Peso          decimal.Decimal
			Costo         decimal.Decimal
			StockAnterior decimal.Decimal
			StockNuevo    decimal.Decimal
		}
		var insumosOK []insumoOK
		pesoInsumos := decimal.Zero
		costoTotal := decimal.Zero
		for _, in := range req.Insumos {
			if in.Peso.LessThanOrEqual(decimal.Zero) {
				return errorHTTP{codigo: http.StatusBadRequest, msg: "peso de insumo inválido"}
			}
			prod := lecturas.productos[in.ProductoID]
			st := lecturas.stocks[in.ProductoID]
			if prod == nil || tienda.Cadena(prod, "carniceriaId") != s.CarniceriaID.String() || st == nil || !st.existe {
				return errorHTTP{codigo: http.StatusBadRequest, msg: "existencia insuficiente"}
			}
			if st.cantidad.LessThan(in.Peso) {
				return errorHTTP{codigo: http.StatusBadRequest, msg: "existencia insuficiente"}
			}
			nueva := st.cantidad.Sub(in.Peso)
			st.cantidad = nueva
			st.sucio = true
			pesoInsumos = pesoInsumos.Add(in.Peso)
			costoTotal = costoTotal.Add(in.Peso.Mul(st.costo))
			insumosOK = append(insumosOK, insumoOK{
				ProductoID:    in.ProductoID,
				Nombre:        tienda.Cadena(prod, "nombre"),
				Unidad:        tienda.Cadena(prod, "unidad"),
				Peso:          in.Peso,
				Costo:         st.costo,
				StockAnterior: nueva.Add(in.Peso),
				StockNuevo:    nueva,
			})
		}

		resultados := req.resultadosEfectivos()
		if len(resultados) == 0 {
			return errorHTTP{codigo: http.StatusBadRequest, msg: "agregue al menos un producto"}
		}
		pesoSalida := decimal.Zero
		for _, res := range resultados {
			if !res.Peso.GreaterThan(decimal.Zero) {
				return errorHTTP{codigo: http.StatusBadRequest, msg: "cada producto necesita un peso que sale"}
			}
			pesoSalida = pesoSalida.Add(res.Peso)
		}
		if pesoSalida.GreaterThan(pesoInsumos) {
			return errorHTTP{codigo: http.StatusBadRequest, msg: "el peso que sale no puede superar el que entra"}
		}
		merma := pesoInsumos.Sub(pesoSalida)
		sugerido = decimal.Zero
		if pesoSalida.GreaterThan(decimal.Zero) {
			sugerido = costoTotal.Div(pesoSalida).Round(4)
		}

		guardados := make([]resultadoGuardado, 0, len(resultados))
		for i, res := range resultados {
			g, err := aplicarResultado(s.CarniceriaID, res, sugerido, lecturas, lecturas.nuevosIDs[i])
			if err != nil {
				return err
			}
			guardados = append(guardados, g)
		}
		primero := guardados[0]

		ahora := time.Now()
		creadaEn := ahora
		usuarioID := s.UsuarioID
		if editando {
			creadaEn = tienda.Fecha(lecturas.prep, "creadaEn")
			if uid := tienda.UUID(lecturas.prep, "usuarioId"); uid != uuid.Nil {
				usuarioID = uid
			}
			v.ID = prepID
		} else {
			v.ID = uuid.New()
		}
		v.ProductoResultadoID = primero.ProductoID
		v.PesoResultado = pesoSalida
		v.MermaKg = merma
		v.PrecioVentaAplicado = primero.Precio
		v.CreadaEn = tienda.RFC3339(creadaEn)

		insumosArr := make([]map[string]any, 0, len(insumosOK))
		for _, in := range insumosOK {
			insumosArr = append(insumosArr, map[string]any{
				"productoId":    in.ProductoID.String(),
				"nombre":        in.Nombre,
				"unidad":        in.Unidad,
				"peso":          tienda.Texto(in.Peso),
				"costoUnitario": tienda.Texto(in.Costo),
			})
		}
		resultadosArr := make([]map[string]any, 0, len(guardados))
		for _, g := range guardados {
			resultadosArr = append(resultadosArr, map[string]any{
				"productoId":  g.ProductoID.String(),
				"nombre":      g.Nombre,
				"unidad":      g.Unidad,
				"peso":        tienda.Texto(g.Peso),
				"precioVenta": tienda.Texto(g.Precio),
			})
		}

		if lecturas.consecutivoLeido {
			if err := tx.Set(h.db.Ref("consecutivos", s.CarniceriaID.String()), map[string]any{
				"ultimo":          lecturas.consecutivoUltimo,
				"productoNumero":  lecturas.productoNumero,
				"proveedorNumero": lecturas.proveedorNumero,
			}, firestore.MergeAll); err != nil {
				return err
			}
		}
		for _, np := range lecturas.productosNuevos {
			if err := tx.Set(h.db.Ref("productos", np.ID.String()), map[string]any{
				"carniceriaId": s.CarniceriaID.String(),
				"nombre":       np.Nombre,
				"unidad":       "kg",
				"precioVenta":  tienda.Texto(np.Precio),
				"activo":       true,
				"uso":          "terminado",
				"categoria":    "preparado",
				"numero":       np.Numero,
				"creadoEn":     ahora,
			}); err != nil {
				return err
			}
		}
		for id, precio := range lecturas.preciosNuevos {
			if err := tx.Update(h.db.Ref("productos", id.String()), []firestore.Update{
				{Path: "precioVenta", Value: tienda.Texto(precio)},
			}); err != nil {
				return err
			}
		}
		for id, st := range lecturas.stocks {
			if st == nil || !st.sucio {
				continue
			}
			if err := tx.Set(h.db.Ref("existencias", tienda.ClavePar(s.SucursalActiva, id)), map[string]any{
				"cantidad":      tienda.Texto(st.cantidad),
				"costoPromedio": tienda.Texto(st.costo),
			}); err != nil {
				return err
			}
		}
		if err := tx.Set(h.db.Ref("preparaciones", v.ID.String()), map[string]any{
			"carniceriaId":        s.CarniceriaID.String(),
			"sucursalId":          s.SucursalActiva.String(),
			"usuarioId":           usuarioID.String(),
			"productoResultadoId": primero.ProductoID.String(),
			"pesoResultado":       tienda.Texto(pesoSalida),
			"mermaKg":             tienda.Texto(merma),
			"costoSugerido":       tienda.Texto(sugerido),
			"precioVentaAplicado": tienda.Texto(primero.Precio),
			"creadaEn":            creadaEn,
			"insumos":             insumosArr,
			"resultados":          resultadosArr,
		}); err != nil {
			return err
		}

		lineasAud := make([]map[string]any, 0, len(insumosOK)+len(guardados))
		for _, in := range insumosOK {
			lineasAud = append(lineasAud, map[string]any{
				"tipo":          "insumo",
				"producto":      in.Nombre,
				"unidad":        in.Unidad,
				"cantidad":      in.Peso.String(),
				"stockAnterior": in.StockAnterior.String(),
				"stockNuevo":    in.StockNuevo.String(),
			})
		}
		nombres := make([]string, 0, len(guardados))
		for _, g := range guardados {
			nombres = append(nombres, g.Nombre)
			lineasAud = append(lineasAud, map[string]any{
				"tipo":          "resultado",
				"producto":      g.Nombre,
				"unidad":        g.Unidad,
				"cantidad":      g.Peso.String(),
				"stockAnterior": g.StockAnterior.String(),
				"stockNuevo":    g.StockNuevo.String(),
				"nuevo":         g.Nuevo,
			})
		}

		actor := auditoria.NombreActor(s)
		accion := auditoria.AccionCrear
		resumen := fmt.Sprintf("%s preparó %s kg que salen en %s. Entra %s kg y la diferencia es %s kg",
			actor, auditoria.FormatearCantidad(pesoSalida), strings.Join(nombres, ", "),
			auditoria.FormatearCantidad(pesoInsumos), auditoria.FormatearCantidad(merma))
		if editando {
			accion = auditoria.AccionModificar
			resumen = fmt.Sprintf("%s modificó la preparación. Entra %s kg, salen %s kg en %s y la diferencia es %s kg",
				actor, auditoria.FormatearCantidad(pesoInsumos), auditoria.FormatearCantidad(pesoSalida),
				strings.Join(nombres, ", "), auditoria.FormatearCantidad(merma))
		}
		var anterior any
		if primero.CambioPrecio && !editando {
			resumen = fmt.Sprintf("%s preparó %s y cambió el precio de %s a %s",
				actor, primero.Nombre, auditoria.FormatearPesos(primero.PrecioAnterior), auditoria.FormatearPesos(primero.Precio))
			anterior = map[string]any{"precioVenta": primero.PrecioAnterior.String()}
		}
		nuevo := map[string]any{
			"productos": nombres,
			"pesoEntra": pesoInsumos.String(),
			"pesoSale":  pesoSalida.String(),
			"mermaKg":   merma.String(),
			"lineas":    lineasAud,
		}
		ev := auditoria.DesdeSesion(s, accion, auditoria.EntidadPreparacion, auditoria.IDPtr(v.ID), resumen, anterior, nuevo)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderError(w, err)
		return
	}
	if acceso.Permitido(r.Context(), h.db, s, acceso.Inventario, true) {
		v.CostoSugerido = &sugerido
	}
	codigo := http.StatusCreated
	if editando {
		codigo = http.StatusOK
	}
	plataforma.JSON(w, codigo, v)
}

type errorCliente struct {
	msg string
}

func (e errorCliente) Error() string { return e.msg }

type errorHTTP struct {
	codigo int
	msg    string
}

func (e errorHTTP) Error() string { return e.msg }

func responderError(w http.ResponseWriter, err error) {
	var httpErr errorHTTP
	if errors.As(err, &httpErr) {
		plataforma.ErrorJSON(w, httpErr.codigo, httpErr.msg)
		return
	}
	var cliente errorCliente
	if errors.As(err, &cliente) {
		plataforma.ErrorJSON(w, http.StatusBadRequest, cliente.Error())
		return
	}
	plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
}

type resultadoGuardado struct {
	ProductoID     uuid.UUID
	Nombre         string
	Unidad         string
	Peso           decimal.Decimal
	Precio         decimal.Decimal
	PrecioAnterior decimal.Decimal
	CambioPrecio   bool
	Nuevo          bool
	StockAnterior  decimal.Decimal
	StockNuevo     decimal.Decimal
}

type stockEstado struct {
	existe   bool
	cantidad decimal.Decimal
	costo    decimal.Decimal
	sucio    bool
}

type productoNuevo struct {
	ID     uuid.UUID
	Nombre string
	Precio decimal.Decimal
	Numero int
}

type lecturasGuardar struct {
	prep              map[string]any
	productos         map[uuid.UUID]map[string]any
	stocks            map[uuid.UUID]*stockEstado
	nuevosIDs         []uuid.UUID
	productosNuevos   []productoNuevo
	preciosNuevos     map[uuid.UUID]decimal.Decimal
	consecutivoLeido  bool
	consecutivoUltimo any
	productoNumero    int
	proveedorNumero   int
}

func (h *Handler) leerParaGuardar(tx *firestore.Transaction, s plataforma.Sesion, req CrearReq, prepID uuid.UUID, editando bool) (*lecturasGuardar, error) {
	out := &lecturasGuardar{
		productos:     map[uuid.UUID]map[string]any{},
		stocks:        map[uuid.UUID]*stockEstado{},
		preciosNuevos: map[uuid.UUID]decimal.Decimal{},
	}
	ids := map[uuid.UUID]struct{}{}
	agregar := func(id uuid.UUID) {
		if id != uuid.Nil {
			ids[id] = struct{}{}
		}
	}

	if editando {
		prep, err := tienda.TxLeer(tx, h.db.Ref("preparaciones", prepID.String()))
		if err != nil {
			return nil, err
		}
		if prep == nil || tienda.Cadena(prep, "carniceriaId") != s.CarniceriaID.String() || tienda.Cadena(prep, "sucursalId") != s.SucursalActiva.String() {
			return nil, errorHTTP{codigo: http.StatusNotFound, msg: "preparación no encontrada"}
		}
		out.prep = prep
		agregar(tienda.UUID(prep, "productoResultadoId"))
		for _, item := range tienda.Mapas(prep["insumos"]) {
			agregar(tienda.UUID(item, "productoId"))
		}
		for _, item := range tienda.Mapas(prep["resultados"]) {
			agregar(tienda.UUID(item, "productoId"))
		}
	}

	for _, in := range req.Insumos {
		agregar(in.ProductoID)
	}
	resultados := req.resultadosEfectivos()
	out.nuevosIDs = make([]uuid.UUID, len(resultados))
	hayNuevo := false
	for i, res := range resultados {
		if res.ProductoID != nil {
			agregar(*res.ProductoID)
			continue
		}
		id := uuid.New()
		out.nuevosIDs[i] = id
		agregar(id)
		hayNuevo = true
	}

	for id := range ids {
		pm, err := tienda.TxLeer(tx, h.db.Ref("productos", id.String()))
		if err != nil {
			return nil, err
		}
		out.productos[id] = pm
		em, err := tienda.TxLeer(tx, h.db.Ref("existencias", tienda.ClavePar(s.SucursalActiva, id)))
		if err != nil {
			return nil, err
		}
		st := &stockEstado{}
		if em != nil {
			st.existe = true
			st.cantidad = tienda.Dinero(em, "cantidad")
			st.costo = tienda.Dinero(em, "costoPromedio")
		}
		out.stocks[id] = st
	}

	if hayNuevo {
		cm, err := tienda.TxLeer(tx, h.db.Ref("consecutivos", s.CarniceriaID.String()))
		if err != nil {
			return nil, err
		}
		out.consecutivoLeido = true
		out.productoNumero = tienda.Entero(cm, "productoNumero")
		out.proveedorNumero = tienda.Entero(cm, "proveedorNumero")
		if cm != nil {
			out.consecutivoUltimo = cm["ultimo"]
		} else {
			out.consecutivoUltimo = int64(0)
		}
	}
	return out, nil
}

func aplicarResultado(carniceriaID uuid.UUID, r ResultadoReq, sugerido decimal.Decimal, lecturas *lecturasGuardar, nuevoID uuid.UUID) (resultadoGuardado, error) {
	g := resultadoGuardado{Peso: r.Peso, Unidad: "kg", Precio: r.Precio}
	if r.ProductoID != nil {
		g.ProductoID = *r.ProductoID
		prod := lecturas.productos[g.ProductoID]
		if prod == nil || tienda.Cadena(prod, "carniceriaId") != carniceriaID.String() || !tienda.Bool(prod, "activo") {
			return g, errorCliente{msg: "producto resultado inválido"}
		}
		g.Nombre = tienda.Cadena(prod, "nombre")
		g.Unidad = tienda.Cadena(prod, "unidad")
		precioActual := tienda.Dinero(prod, "precioVenta")
		g.Precio = precioActual
		g.PrecioAnterior = precioActual
		if r.ActualizarPrecio != nil && *r.ActualizarPrecio {
			if r.Precio.IsNegative() {
				return g, errorCliente{msg: "precio de venta inválido"}
			}
			lecturas.preciosNuevos[g.ProductoID] = r.Precio
			prod["precioVenta"] = tienda.Texto(r.Precio)
			g.Precio = r.Precio
			g.CambioPrecio = !precioActual.Equal(r.Precio)
		}
	} else {
		g.Nuevo = true
		g.Nombre = strings.TrimSpace(r.Nombre)
		if g.Nombre == "" || r.Precio.IsNegative() {
			return g, errorCliente{msg: "nombre y precio del nuevo producto requeridos"}
		}
		g.ProductoID = nuevoID
		lecturas.productoNumero++
		lecturas.productosNuevos = append(lecturas.productosNuevos, productoNuevo{
			ID: g.ProductoID, Nombre: g.Nombre, Precio: r.Precio, Numero: lecturas.productoNumero,
		})
		lecturas.productos[g.ProductoID] = map[string]any{
			"carniceriaId": carniceriaID.String(),
			"nombre":       g.Nombre,
			"unidad":       "kg",
			"precioVenta":  tienda.Texto(r.Precio),
			"activo":       true,
			"uso":          "terminado",
			"categoria":    "preparado",
		}
		g.Precio = r.Precio
	}

	st := lecturas.stocks[g.ProductoID]
	if st == nil {
		st = &stockEstado{}
		lecturas.stocks[g.ProductoID] = st
	}
	cantRes := decimal.Zero
	costoRes := decimal.Zero
	if st.existe {
		cantRes = st.cantidad
		costoRes = st.costo
	}
	nuevaCant := cantRes.Add(r.Peso)
	nuevoCosto := sugerido
	if !cantRes.IsZero() {
		nuevoCosto = cantRes.Mul(costoRes).Add(r.Peso.Mul(sugerido)).Div(nuevaCant).Round(4)
	}
	st.existe = true
	st.cantidad = nuevaCant
	st.costo = nuevoCosto
	st.sucio = true
	g.StockAnterior = cantRes
	g.StockNuevo = nuevaCant
	return g, nil
}

type lineaDetalle struct {
	ProductoID uuid.UUID       `json:"productoId"`
	Nombre     string          `json:"nombre"`
	Peso       decimal.Decimal `json:"peso"`
	Precio     decimal.Decimal `json:"precio,omitempty"`
}

type detallePreparacion struct {
	ID         uuid.UUID      `json:"id"`
	Insumos    []lineaDetalle `json:"insumos"`
	Resultados []lineaDetalle `json:"resultados"`
}

func (h *Handler) detalle(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	m, err := h.db.Leer(r.Context(), "preparaciones", id.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() || tienda.Cadena(m, "sucursalId") != s.SucursalActiva.String() {
		plataforma.ErrorJSON(w, http.StatusNotFound, "preparación no encontrada")
		return
	}

	insumos, err := h.lineasDesde(r.Context(), tienda.Mapas(m["insumos"]), false)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	resultados, err := h.lineasDesde(r.Context(), tienda.Mapas(m["resultados"]), true)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if insumos == nil {
		insumos = []lineaDetalle{}
	}
	if resultados == nil {
		resultados = []lineaDetalle{}
	}
	plataforma.JSON(w, http.StatusOK, detallePreparacion{ID: id, Insumos: insumos, Resultados: resultados})
}

func (h *Handler) lineasDesde(ctx context.Context, items []map[string]any, conPrecio bool) ([]lineaDetalle, error) {
	out := make([]lineaDetalle, 0, len(items))
	for _, item := range items {
		id := tienda.UUID(item, "productoId")
		pm, err := h.db.Leer(ctx, "productos", id.String())
		if err != nil {
			return nil, err
		}
		if pm == nil {
			continue
		}
		l := lineaDetalle{
			ProductoID: id,
			Nombre:     tienda.Cadena(pm, "nombre"),
			Peso:       tienda.Dinero(item, "peso"),
		}
		if conPrecio {
			l.Precio = tienda.Dinero(item, "precioVenta")
		}
		out = append(out, l)
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Peso.GreaterThan(out[j].Peso) })
	return out, nil
}

func (h *Handler) eliminar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}

	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		prep, err := tienda.TxLeer(tx, h.db.Ref("preparaciones", id.String()))
		if err != nil {
			return err
		}
		if prep == nil || tienda.Cadena(prep, "carniceriaId") != s.CarniceriaID.String() || tienda.Cadena(prep, "sucursalId") != s.SucursalActiva.String() {
			return errorHTTP{codigo: http.StatusNotFound, msg: "preparación no encontrada"}
		}
		lecturas := &lecturasGuardar{
			prep:      prep,
			productos: map[uuid.UUID]map[string]any{},
			stocks:    map[uuid.UUID]*stockEstado{},
		}
		ids := map[uuid.UUID]struct{}{}
		ids[tienda.UUID(prep, "productoResultadoId")] = struct{}{}
		for _, item := range tienda.Mapas(prep["insumos"]) {
			ids[tienda.UUID(item, "productoId")] = struct{}{}
		}
		for _, item := range tienda.Mapas(prep["resultados"]) {
			ids[tienda.UUID(item, "productoId")] = struct{}{}
		}
		for pid := range ids {
			if pid == uuid.Nil {
				continue
			}
			pm, err := tienda.TxLeer(tx, h.db.Ref("productos", pid.String()))
			if err != nil {
				return err
			}
			lecturas.productos[pid] = pm
			em, err := tienda.TxLeer(tx, h.db.Ref("existencias", tienda.ClavePar(s.SucursalActiva, pid)))
			if err != nil {
				return err
			}
			st := &stockEstado{}
			if em != nil {
				st.existe = true
				st.cantidad = tienda.Dinero(em, "cantidad")
				st.costo = tienda.Dinero(em, "costoPromedio")
			}
			lecturas.stocks[pid] = st
		}
		if err := revertirStock(lecturas); err != nil {
			return err
		}
		for pid, st := range lecturas.stocks {
			if st == nil || !st.sucio {
				continue
			}
			if err := tx.Set(h.db.Ref("existencias", tienda.ClavePar(s.SucursalActiva, pid)), map[string]any{
				"cantidad":      tienda.Texto(st.cantidad),
				"costoPromedio": tienda.Texto(st.costo),
			}); err != nil {
				return err
			}
		}
		if err := tx.Delete(h.db.Ref("preparaciones", id.String())); err != nil {
			return err
		}
		pesoResultado := tienda.Dinero(prep, "pesoResultado")
		merma := tienda.Dinero(prep, "mermaKg")
		entra := pesoResultado.Add(merma)
		resumen := fmt.Sprintf("%s eliminó la preparación de %s kg que salían y %s kg de diferencia",
			auditoria.NombreActor(s), auditoria.FormatearCantidad(pesoResultado), auditoria.FormatearCantidad(merma))
		ev := auditoria.DesdeSesion(s, auditoria.AccionEliminar, auditoria.EntidadPreparacion, auditoria.IDPtr(id), resumen, map[string]any{
			"pesoEntra": entra.String(),
			"pesoSale":  pesoResultado.String(),
			"mermaKg":   merma.String(),
		}, nil)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderError(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]bool{"ok": true})
}

type movimientoStock struct {
	ProductoID uuid.UUID
	Nombre     string
	Peso       decimal.Decimal
}

func revertirStock(lecturas *lecturasGuardar) error {
	prep := lecturas.prep
	resultados := movimientosDesde(tienda.Mapas(prep["resultados"]), lecturas)
	if len(resultados) == 0 {
		prodID := tienda.UUID(prep, "productoResultadoId")
		nombre := nombreMovimiento(prodID, "", lecturas)
		if nombre == "" && lecturas.productos[prodID] == nil {
			return errors.New("no rows in result set")
		}
		resultados = []movimientoStock{{
			ProductoID: prodID,
			Nombre:     nombre,
			Peso:       tienda.Dinero(prep, "pesoResultado"),
		}}
	}
	for _, m := range resultados {
		st := lecturas.stocks[m.ProductoID]
		if st == nil || !st.existe || st.cantidad.LessThan(m.Peso) {
			return errorCliente{msg: fmt.Sprintf("no se puede cambiar la preparación: %s ya no tiene los %s kg que salieron", m.Nombre, auditoria.FormatearCantidad(m.Peso))}
		}
		st.cantidad = st.cantidad.Sub(m.Peso)
		st.sucio = true
	}

	insumos := movimientosDesde(tienda.Mapas(prep["insumos"]), lecturas)
	for _, m := range insumos {
		st := lecturas.stocks[m.ProductoID]
		if st == nil {
			st = &stockEstado{}
			lecturas.stocks[m.ProductoID] = st
		}
		if st.existe {
			st.cantidad = st.cantidad.Add(m.Peso)
		} else {
			st.existe = true
			st.cantidad = m.Peso
			st.costo = decimal.Zero
		}
		st.sucio = true
	}
	return nil
}

func movimientosDesde(items []map[string]any, lecturas *lecturasGuardar) []movimientoStock {
	out := make([]movimientoStock, 0, len(items))
	for _, item := range items {
		id := tienda.UUID(item, "productoId")
		nombre := nombreMovimiento(id, tienda.Cadena(item, "nombre"), lecturas)
		out = append(out, movimientoStock{
			ProductoID: id,
			Nombre:     nombre,
			Peso:       tienda.Dinero(item, "peso"),
		})
	}
	return out
}

func nombreMovimiento(id uuid.UUID, almacenado string, lecturas *lecturasGuardar) string {
	if pm := lecturas.productos[id]; pm != nil {
		return tienda.Cadena(pm, "nombre")
	}
	return almacenado
}

func textoLineas(items []map[string]any, cargarNombre func(uuid.UUID) (string, bool, error)) (string, error) {
	type linea struct {
		nombre string
		peso   decimal.Decimal
	}
	lineas := make([]linea, 0, len(items))
	for _, item := range items {
		id := tienda.UUID(item, "productoId")
		nombre, ok, err := cargarNombre(id)
		if err != nil {
			return "", err
		}
		if !ok {
			continue
		}
		lineas = append(lineas, linea{nombre: nombre, peso: tienda.Dinero(item, "peso")})
	}
	sort.SliceStable(lineas, func(i, j int) bool { return lineas[i].peso.GreaterThan(lineas[j].peso) })
	partes := make([]string, 0, len(lineas))
	for _, l := range lineas {
		partes = append(partes, l.nombre+" · "+formatoPesoLista(l.peso)+" kg")
	}
	return strings.Join(partes, ", "), nil
}

func formatoPesoLista(d decimal.Decimal) string {
	s := d.Round(3).StringFixed(3)
	if strings.Contains(s, ".") {
		s = strings.TrimRight(s, "0")
		s = strings.TrimRight(s, ".")
	}
	return s
}

func textoFecha(m map[string]any, k string) string {
	if t := tienda.Fecha(m, k); !t.IsZero() {
		return tienda.RFC3339(t)
	}
	return tienda.Cadena(m, k)
}
