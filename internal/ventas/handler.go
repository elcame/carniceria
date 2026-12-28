package ventas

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

type ItemReq struct {
	ProductoID     uuid.UUID       `json:"productoId"`
	Cantidad       decimal.Decimal `json:"cantidad"`
	PrecioUnitario decimal.Decimal `json:"precioUnitario"`
}

type CrearReq struct {
	ClienteID *uuid.UUID `json:"clienteId"`
	ConSaldo  bool       `json:"conSaldo"`
	Items     []ItemReq  `json:"items"`
}

type ItemVista struct {
	ProductoID     uuid.UUID        `json:"productoId"`
	Nombre         string           `json:"nombre,omitempty"`
	Cantidad       decimal.Decimal  `json:"cantidad"`
	PrecioUnitario decimal.Decimal  `json:"precioUnitario"`
	CostoUnitario  *decimal.Decimal `json:"costoUnitario,omitempty"`
	Subtotal       decimal.Decimal  `json:"subtotal"`
}

type VentaVista struct {
	ID              uuid.UUID       `json:"id"`
	SucursalID      uuid.UUID       `json:"sucursalId"`
	ClienteID       *uuid.UUID      `json:"clienteId,omitempty"`
	ClienteNom      string          `json:"clienteNombre,omitempty"`
	Consecutivo     int64           `json:"consecutivo"`
	Estado          string          `json:"estado"`
	Total           decimal.Decimal `json:"total"`
	Pagado          decimal.Decimal `json:"pagado"`
	Saldo           decimal.Decimal `json:"saldo"`
	MotivoAnulacion string          `json:"motivoAnulacion,omitempty"`
	CreadaEn        string          `json:"creadaEn"`
	Items           []ItemVista     `json:"items,omitempty"`
	Pagos           []PagoVista     `json:"pagos,omitempty"`
}

type ResumenDia struct {
	Efectivo       decimal.Decimal `json:"efectivo"`
	Transferencias decimal.Decimal `json:"transferencias"`
	Total          decimal.Decimal `json:"total"`
	CantidadVentas int64           `json:"cantidadVentas"`
}

type ListadoDia struct {
	Ventas  []VentaVista `json:"ventas"`
	Resumen ResumenDia   `json:"resumen"`
}

type Handler struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

type falloHTTP struct {
	codigo int
	msg    string
}

func (e falloHTTP) Error() string { return e.msg }

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador) *Handler {
	return &Handler{db: db, aud: aud}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Ventas)
	cambiar := acceso.Modificar(h.db, acceso.Ventas)
	r.With(ver).Get("/api/ventas", h.listar)
	r.With(ver).Get("/api/ventas/{id}", h.obtener)
	r.With(cambiar).Post("/api/ventas", h.crear)
	r.With(cambiar).Post("/api/ventas/{id}/pagos", h.registrarPagos)
	r.With(cambiar).Post("/api/ventas/{id}/anular", h.anular)
}

func textoFecha(m map[string]any, k string) string {
	if t := tienda.Fecha(m, k); !t.IsZero() {
		return tienda.RFC3339(t)
	}
	return tienda.Cadena(m, k)
}

func responderFallo(w http.ResponseWriter, err error) {
	var fh falloHTTP
	if errors.As(err, &fh) {
		plataforma.ErrorJSON(w, fh.codigo, fh.msg)
		return
	}
	plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
}

func (h *Handler) pagosDeVenta(ctx context.Context, ventaID uuid.UUID) ([]*firestore.DocumentSnapshot, error) {
	return h.db.Donde(ctx, "ventaPagos", "ventaId", ventaID.String())
}

func sumarPagos(docs []*firestore.DocumentSnapshot) decimal.Decimal {
	total := decimal.Zero
	for _, doc := range docs {
		total = total.Add(tienda.Dinero(tienda.Datos(doc), "monto"))
	}
	return total
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	dia := r.URL.Query().Get("fecha")
	if dia == "" {
		dia = time.Now().Format("2006-01-02")
	} else if _, err := time.ParseInLocation("2006-01-02", dia, time.Local); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	docs, err := h.db.Donde(r.Context(), "ventas", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	type fila struct {
		v VentaVista
		t time.Time
	}
	var filas []fila
	nombres := map[string]string{}
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.UUID(m, "sucursalId") != s.SucursalActiva {
			continue
		}
		if tienda.Dia(m, "creadaEn") != dia {
			continue
		}
		pagos, err := h.pagosDeVenta(r.Context(), tienda.ID(doc))
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		v := VentaVista{
			ID:              tienda.ID(doc),
			SucursalID:      tienda.UUID(m, "sucursalId"),
			ClienteID:       tienda.UUIDPtr(m, "clienteId"),
			Consecutivo:     tienda.Entero64(m, "consecutivo"),
			Estado:          tienda.Cadena(m, "estado"),
			Total:           tienda.Dinero(m, "total"),
			Pagado:          sumarPagos(pagos),
			MotivoAnulacion: tienda.Cadena(m, "motivoAnulacion"),
			CreadaEn:        textoFecha(m, "creadaEn"),
		}
		v.Saldo = v.Total.Sub(v.Pagado)
		if v.ClienteID != nil {
			nom, ok := nombres[v.ClienteID.String()]
			if !ok {
				cm, err := h.db.Leer(r.Context(), "clientes", v.ClienteID.String())
				if err != nil {
					plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
					return
				}
				nom = tienda.Cadena(cm, "nombre")
				nombres[v.ClienteID.String()] = nom
			}
			v.ClienteNom = nom
		}
		filas = append(filas, fila{v: v, t: tienda.Fecha(m, "creadaEn")})
	}
	sort.Slice(filas, func(i, j int) bool {
		if !filas[i].t.Equal(filas[j].t) {
			return filas[i].t.After(filas[j].t)
		}
		return filas[i].v.ID.String() > filas[j].v.ID.String()
	})
	out := make([]VentaVista, 0, len(filas))
	var resumen ResumenDia
	for _, f := range filas {
		out = append(out, f.v)
		if f.v.Estado != "vigente" {
			continue
		}
		resumen.Total = resumen.Total.Add(f.v.Total)
		resumen.CantidadVentas++
		pagos, err := h.pagosDeVenta(r.Context(), f.v.ID)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		for _, p := range pagos {
			pm := tienda.Datos(p)
			monto := tienda.Dinero(pm, "monto")
			switch tienda.Cadena(pm, "medio") {
			case "efectivo":
				resumen.Efectivo = resumen.Efectivo.Add(monto)
			case "transferencia", "nequi":
				resumen.Transferencias = resumen.Transferencias.Add(monto)
			}
		}
	}
	plataforma.JSON(w, http.StatusOK, ListadoDia{Ventas: out, Resumen: resumen})
}

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	v, err := h.cargar(r.Context(), s, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "venta no encontrada")
		return
	}
	plataforma.JSON(w, http.StatusOK, v)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var req CrearReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if len(req.Items) == 0 {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "agregue al menos un producto")
		return
	}
	if req.ConSaldo {
		if req.ClienteID == nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "cliente requerido cuando queda saldo")
			return
		}
	}
	if req.ClienteID != nil {
		cm, err := h.db.Leer(r.Context(), "clientes", req.ClienteID.String())
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if cm == nil || tienda.Cadena(cm, "carniceriaId") != s.CarniceriaID.String() {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "cliente inválido")
			return
		}
	}

	var (
		ventaID     uuid.UUID
		consecutivo int64
		total       decimal.Decimal
		items       []ItemVista
	)
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		ventaID = uuid.Nil
		consecutivo = 0
		total = decimal.Zero
		items = nil

		consRef := h.db.Ref("consecutivos", s.CarniceriaID.String())
		cons, err := tienda.TxLeer(tx, consRef)
		if err != nil {
			return err
		}
		if cons == nil {
			return errors.New("consecutivo no encontrado")
		}

		type prodLeido struct {
			nombre string
			unidad string
			ok     bool
		}
		type stockLeido struct {
			existe bool
			cant   decimal.Decimal
			costo  decimal.Decimal
			datos  map[string]any
		}
		productos := map[string]prodLeido{}
		stocks := map[string]stockLeido{}
		for _, it := range req.Items {
			pid := it.ProductoID.String()
			if _, ok := productos[pid]; !ok {
				pm, err := tienda.TxLeer(tx, h.db.Ref("productos", pid))
				if err != nil {
					return err
				}
				p := prodLeido{}
				if pm != nil && tienda.Cadena(pm, "carniceriaId") == s.CarniceriaID.String() && tienda.Bool(pm, "activo") {
					p.ok = true
					p.nombre = tienda.Cadena(pm, "nombre")
					p.unidad = tienda.Cadena(pm, "unidad")
				}
				productos[pid] = p
			}
			clave := tienda.ClavePar(s.SucursalActiva, it.ProductoID)
			if _, ok := stocks[clave]; !ok {
				em, err := tienda.TxLeer(tx, h.db.Ref("existencias", clave))
				if err != nil {
					return err
				}
				st := stockLeido{}
				if em != nil {
					st.existe = true
					st.cant = tienda.Dinero(em, "cantidad")
					st.costo = tienda.Dinero(em, "costoPromedio")
					st.datos = em
				}
				stocks[clave] = st
			}
		}

		consecutivo = tienda.Entero64(cons, "ultimo") + 1

		type linea struct {
			ItemReq
			Costo         decimal.Decimal
			Subtotal      decimal.Decimal
			Nombre        string
			Unidad        string
			StockAnterior decimal.Decimal
			StockNuevo    decimal.Decimal
		}
		var lineas []linea
		restante := map[string]decimal.Decimal{}
		for clave, st := range stocks {
			restante[clave] = st.cant
		}
		for _, it := range req.Items {
			if it.Cantidad.LessThanOrEqual(decimal.Zero) || it.PrecioUnitario.IsNegative() {
				return falloHTTP{http.StatusBadRequest, "ítem inválido"}
			}
			p := productos[it.ProductoID.String()]
			if !p.ok {
				return falloHTTP{http.StatusBadRequest, "producto inválido"}
			}
			clave := tienda.ClavePar(s.SucursalActiva, it.ProductoID)
			st := stocks[clave]
			cant := restante[clave]
			if !st.existe || cant.LessThan(it.Cantidad) {
				return falloHTTP{http.StatusBadRequest, "existencia insuficiente de " + p.nombre}
			}
			nueva := cant.Sub(it.Cantidad)
			restante[clave] = nueva
			sub := it.Cantidad.Mul(it.PrecioUnitario).Round(2)
			total = total.Add(sub)
			lineas = append(lineas, linea{
				ItemReq:       it,
				Costo:         st.costo,
				Subtotal:      sub,
				Nombre:        p.nombre,
				Unidad:        p.unidad,
				StockAnterior: cant,
				StockNuevo:    nueva,
			})
		}

		if err := tx.Update(consRef, []firestore.Update{{Path: "ultimo", Value: consecutivo}}); err != nil {
			return err
		}
		escrito := map[string]bool{}
		for _, l := range lineas {
			clave := tienda.ClavePar(s.SucursalActiva, l.ProductoID)
			if escrito[clave] {
				continue
			}
			escrito[clave] = true
			st := stocks[clave]
			doc := map[string]any{
				"cantidad":      tienda.Texto(restante[clave]),
				"costoPromedio": tienda.Texto(st.costo),
				"sucursalId":    s.SucursalActiva.String(),
				"productoId":    l.ProductoID.String(),
			}
			if err := tx.Set(h.db.Ref("existencias", clave), doc); err != nil {
				return err
			}
		}

		ventaID = uuid.New()
		itemsDoc := make([]map[string]any, 0, len(lineas))
		items = make([]ItemVista, 0, len(lineas))
		for _, l := range lineas {
			itemsDoc = append(itemsDoc, map[string]any{
				"productoId":     l.ProductoID.String(),
				"nombre":         l.Nombre,
				"cantidad":       tienda.Texto(l.Cantidad),
				"precioUnitario": tienda.Texto(l.PrecioUnitario),
				"costoUnitario":  tienda.Texto(l.Costo),
				"subtotal":       tienda.Texto(l.Subtotal),
			})
			iv := ItemVista{
				ProductoID: l.ProductoID, Nombre: l.Nombre, Cantidad: l.Cantidad,
				PrecioUnitario: l.PrecioUnitario, Subtotal: l.Subtotal,
			}
			c := l.Costo
			iv.CostoUnitario = &c
			items = append(items, iv)
		}
		ventaDoc := map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"sucursalId":   s.SucursalActiva.String(),
			"usuarioId":    s.UsuarioID.String(),
			"consecutivo":  consecutivo,
			"estado":       "vigente",
			"total":        tienda.Texto(total),
			"creadaEn":     time.Now(),
			"items":        itemsDoc,
		}
		if req.ClienteID != nil {
			ventaDoc["clienteId"] = req.ClienteID.String()
		}
		if err := tx.Set(h.db.Ref("ventas", ventaID.String()), ventaDoc); err != nil {
			return err
		}

		lineasAud := make([]map[string]any, 0, len(lineas))
		for _, l := range lineas {
			lineasAud = append(lineasAud, map[string]any{
				"producto":       l.Nombre,
				"unidad":         l.Unidad,
				"cantidad":       l.Cantidad.String(),
				"precioUnitario": l.PrecioUnitario.String(),
				"subtotal":       l.Subtotal.String(),
				"stockAnterior":  l.StockAnterior.String(),
				"stockNuevo":     l.StockNuevo.String(),
			})
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadVenta,
			auditoria.IDPtr(ventaID),
			fmt.Sprintf("%s registró la venta %d por %s", auditoria.NombreActor(s), consecutivo, auditoria.FormatearPesos(total)),
			nil,
			map[string]any{
				"consecutivo": consecutivo,
				"total":       total.String(),
				"lineas":      lineasAud,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderFallo(w, err)
		return
	}
	if !acceso.Permitido(r.Context(), h.db, s, acceso.Inventario, true) {
		for i := range items {
			items[i].CostoUnitario = nil
		}
	}
	plataforma.JSON(w, http.StatusCreated, VentaVista{
		ID: ventaID, SucursalID: s.SucursalActiva, ClienteID: req.ClienteID,
		Consecutivo: consecutivo, Estado: "vigente", Total: total,
		Pagado: decimal.Zero, Saldo: total,
		CreadaEn: time.Now().Format(time.RFC3339), Items: items,
	})
}

func (h *Handler) anular(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Motivo string `json:"motivo"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Motivo) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "motivo requerido")
		return
	}

	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		ventaRef := h.db.Ref("ventas", id.String())
		m, err := tienda.TxLeer(tx, ventaRef)
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "venta no encontrada"}
		}
		estado := tienda.Cadena(m, "estado")
		sucursalID := tienda.UUID(m, "sucursalId")
		creada := tienda.Fecha(m, "creadaEn")
		consecutivo := tienda.Entero64(m, "consecutivo")
		total := tienda.Dinero(m, "total")
		if estado != "vigente" {
			return falloHTTP{http.StatusBadRequest, "la venta ya está anulada"}
		}
		if s.Rol == "cajero" {
			if sucursalID != s.SucursalActiva || creada.In(time.Local).Format("2006-01-02") != time.Now().Format("2006-01-02") {
				return falloHTTP{http.StatusForbidden, "no puede anular esta venta"}
			}
		}

		type restock struct {
			ProductoID uuid.UUID
			Nombre     string
			Unidad     string
			Cantidad   decimal.Decimal
		}
		var items []restock
		for _, im := range tienda.Mapas(m["items"]) {
			pid := tienda.UUID(im, "productoId")
			pm, err := tienda.TxLeer(tx, h.db.Ref("productos", pid.String()))
			if err != nil {
				return err
			}
			if pm == nil {
				continue
			}
			items = append(items, restock{
				ProductoID: pid,
				Nombre:     tienda.Cadena(pm, "nombre"),
				Unidad:     tienda.Cadena(pm, "unidad"),
				Cantidad:   tienda.Dinero(im, "cantidad"),
			})
		}

		type stockLeido struct {
			existe bool
			cant   decimal.Decimal
			costo  decimal.Decimal
		}
		stocks := map[string]stockLeido{}
		for _, it := range items {
			clave := tienda.ClavePar(sucursalID, it.ProductoID)
			if _, ok := stocks[clave]; ok {
				continue
			}
			em, err := tienda.TxLeer(tx, h.db.Ref("existencias", clave))
			if err != nil {
				return err
			}
			st := stockLeido{}
			if em != nil {
				st.existe = true
				st.cant = tienda.Dinero(em, "cantidad")
				st.costo = tienda.Dinero(em, "costoPromedio")
			}
			stocks[clave] = st
		}

		lineasAud := make([]map[string]any, 0, len(items))
		acum := map[string]decimal.Decimal{}
		for clave, st := range stocks {
			acum[clave] = st.cant
		}
		for _, it := range items {
			clave := tienda.ClavePar(sucursalID, it.ProductoID)
			stockAnt := acum[clave]
			stockNvo := stockAnt.Add(it.Cantidad)
			acum[clave] = stockNvo
			lineasAud = append(lineasAud, map[string]any{
				"producto":      it.Nombre,
				"unidad":        it.Unidad,
				"cantidad":      it.Cantidad.String(),
				"stockAnterior": stockAnt.String(),
				"stockNuevo":    stockNvo.String(),
			})
		}
		escrito := map[string]bool{}
		for _, it := range items {
			clave := tienda.ClavePar(sucursalID, it.ProductoID)
			if escrito[clave] {
				continue
			}
			escrito[clave] = true
			st := stocks[clave]
			doc := map[string]any{
				"cantidad":      tienda.Texto(acum[clave]),
				"costoPromedio": tienda.Texto(st.costo),
				"sucursalId":    sucursalID.String(),
				"productoId":    it.ProductoID.String(),
			}
			if err := tx.Set(h.db.Ref("existencias", clave), doc); err != nil {
				return err
			}
		}

		motivo := strings.TrimSpace(body.Motivo)
		if err := tx.Update(ventaRef, []firestore.Update{
			{Path: "estado", Value: "anulada"},
			{Path: "motivoAnulacion", Value: motivo},
			{Path: "anuladaPor", Value: s.UsuarioID.String()},
			{Path: "anuladaEn", Value: time.Now()},
		}); err != nil {
			return err
		}

		ev := auditoria.Evento{
			CarniceriaID: s.CarniceriaID,
			SucursalID:   auditoria.IDPtr(sucursalID),
			UsuarioID:    s.UsuarioID,
			Rol:          s.Rol,
			Accion:       auditoria.AccionAnular,
			Entidad:      auditoria.EntidadVenta,
			EntidadID:    auditoria.IDPtr(id),
			Resumen:      fmt.Sprintf("%s anuló la venta %d (%s)", auditoria.NombreActor(s), consecutivo, motivo),
			Anterior:     map[string]any{"estado": "vigente"},
			Nuevo: map[string]any{
				"estado":      "anulada",
				"consecutivo": consecutivo,
				"total":       total.String(),
				"motivo":      motivo,
				"lineas":      lineasAud,
			},
		}
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderFallo(w, err)
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"estado": "anulada"})
}

func (h *Handler) cargar(ctx context.Context, s plataforma.Sesion, id uuid.UUID) (VentaVista, error) {
	m, err := h.db.Leer(ctx, "ventas", id.String())
	if err != nil {
		return VentaVista{}, err
	}
	if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
		return VentaVista{}, errors.New("venta no encontrada")
	}
	pagosDocs, err := h.pagosDeVenta(ctx, id)
	if err != nil {
		return VentaVista{}, err
	}
	v := VentaVista{
		ID:              id,
		SucursalID:      tienda.UUID(m, "sucursalId"),
		ClienteID:       tienda.UUIDPtr(m, "clienteId"),
		Consecutivo:     tienda.Entero64(m, "consecutivo"),
		Estado:          tienda.Cadena(m, "estado"),
		Total:           tienda.Dinero(m, "total"),
		Pagado:          sumarPagos(pagosDocs),
		MotivoAnulacion: tienda.Cadena(m, "motivoAnulacion"),
		CreadaEn:        textoFecha(m, "creadaEn"),
	}
	v.Saldo = v.Total.Sub(v.Pagado)
	if v.ClienteID != nil {
		cm, err := h.db.Leer(ctx, "clientes", v.ClienteID.String())
		if err != nil {
			return VentaVista{}, err
		}
		v.ClienteNom = tienda.Cadena(cm, "nombre")
	}

	verCosto := acceso.Permitido(ctx, h.db, s, acceso.Inventario, true)
	for _, im := range tienda.Mapas(m["items"]) {
		pid := tienda.UUID(im, "productoId")
		pm, err := h.db.Leer(ctx, "productos", pid.String())
		if err != nil {
			return VentaVista{}, err
		}
		if pm == nil {
			continue
		}
		it := ItemVista{
			ProductoID:     pid,
			Nombre:         tienda.Cadena(pm, "nombre"),
			Cantidad:       tienda.Dinero(im, "cantidad"),
			PrecioUnitario: tienda.Dinero(im, "precioUnitario"),
			Subtotal:       tienda.Dinero(im, "subtotal"),
		}
		if verCosto {
			c := tienda.Dinero(im, "costoUnitario")
			it.CostoUnitario = &c
		}
		v.Items = append(v.Items, it)
	}

	type pagoFila struct {
		p PagoVista
		t time.Time
	}
	var pagos []pagoFila
	for _, doc := range pagosDocs {
		pm := tienda.Datos(doc)
		pagos = append(pagos, pagoFila{
			p: PagoVista{
				ID:       tienda.ID(doc),
				Medio:    tienda.Cadena(pm, "medio"),
				Monto:    tienda.Dinero(pm, "monto"),
				CreadoEn: textoFecha(pm, "creadoEn"),
			},
			t: tienda.Fecha(pm, "creadoEn"),
		})
	}
	sort.Slice(pagos, func(i, j int) bool {
		if !pagos[i].t.Equal(pagos[j].t) {
			return pagos[i].t.Before(pagos[j].t)
		}
		return pagos[i].p.ID.String() < pagos[j].p.ID.String()
	})
	for _, p := range pagos {
		v.Pagos = append(v.Pagos, p.p)
	}
	return v, nil
}
