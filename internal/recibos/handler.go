package recibos

import (
	"net/http"
	"sort"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type Recibo struct {
	Consecutivo int64           `json:"consecutivo"`
	Estado      string          `json:"estado"`
	Negocio     string          `json:"negocio"`
	NIT         string          `json:"nit"`
	Telefono    string          `json:"telefono"`
	Direccion   string          `json:"direccion"`
	Sucursal    string          `json:"sucursal"`
	Cajero      string          `json:"cajero"`
	Cliente     string          `json:"cliente"`
	Fecha       string          `json:"fecha"`
	Total       decimal.Decimal `json:"total"`
	Pagado      decimal.Decimal `json:"pagado"`
	Saldo       decimal.Decimal `json:"saldo"`
	Formato     string          `json:"formato"`
	Items       []Item          `json:"items"`
	Pagos       []Pago          `json:"pagos"`
}

type Item struct {
	Nombre   string          `json:"nombre"`
	Unidad   string          `json:"unidad"`
	Cantidad decimal.Decimal `json:"cantidad"`
	Precio   decimal.Decimal `json:"precio"`
	Subtotal decimal.Decimal `json:"subtotal"`
}

type Pago struct {
	Medio    string          `json:"medio"`
	Monto    decimal.Decimal `json:"monto"`
	CreadoEn string          `json:"creadoEn"`
}

type Handler struct {
	db *tienda.Cliente
}

func NuevoHandler(db *tienda.Cliente) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.With(acceso.EntrarAlguno(h.db, acceso.Ventas, acceso.Clientes)).Get("/api/recibos/{ventaId}", h.obtener)
}

func textoInstante(m map[string]any, k string) string {
	t := tienda.Fecha(m, k)
	if t.IsZero() {
		return tienda.Cadena(m, k)
	}
	return tienda.RFC3339(t.In(time.Local))
}

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	ventaID, err := uuid.Parse(chi.URLParam(r, "ventaId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}

	venta, err := h.db.Leer(r.Context(), "ventas", ventaID.String())
	if err != nil || venta == nil || tienda.Cadena(venta, "carniceriaId") != s.CarniceriaID.String() {
		plataforma.ErrorJSON(w, http.StatusNotFound, "recibo no encontrado")
		return
	}

	carniceria, errC := h.db.Leer(r.Context(), "carnicerias", tienda.Cadena(venta, "carniceriaId"))
	sucursal, errS := h.db.Leer(r.Context(), "sucursales", tienda.Cadena(venta, "sucursalId"))
	usuario, errU := h.db.Leer(r.Context(), "usuarios", tienda.Cadena(venta, "usuarioId"))
	if errC != nil || errS != nil || errU != nil || carniceria == nil || sucursal == nil || usuario == nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "recibo no encontrado")
		return
	}

	clienteNombre := ""
	if cid := tienda.UUIDPtr(venta, "clienteId"); cid != nil {
		cl, err := h.db.Leer(r.Context(), "clientes", cid.String())
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		clienteNombre = tienda.Cadena(cl, "nombre")
	}

	pagosDocs, err := h.db.Donde(r.Context(), "ventaPagos", "ventaId", ventaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	pagado := decimal.Zero
	type pagoFila struct {
		p      Pago
		creado time.Time
	}
	var pagoFilas []pagoFila
	for _, doc := range pagosDocs {
		m := tienda.Datos(doc)
		monto := tienda.Dinero(m, "monto")
		pagado = pagado.Add(monto)
		pagoFilas = append(pagoFilas, pagoFila{
			p:      Pago{Medio: tienda.Cadena(m, "medio"), Monto: monto, CreadoEn: textoInstante(m, "creadoEn")},
			creado: tienda.Fecha(m, "creadoEn"),
		})
	}
	sort.Slice(pagoFilas, func(i, j int) bool { return pagoFilas[i].creado.Before(pagoFilas[j].creado) })

	recibo := Recibo{
		Consecutivo: tienda.Entero64(venta, "consecutivo"),
		Estado:      tienda.Cadena(venta, "estado"),
		Negocio:     tienda.Cadena(carniceria, "nombre"),
		NIT:         tienda.Cadena(carniceria, "nit"),
		Telefono:    tienda.Cadena(carniceria, "telefono"),
		Direccion:   tienda.Cadena(carniceria, "direccion"),
		Sucursal:    tienda.Cadena(sucursal, "nombre"),
		Cajero:      tienda.Cadena(usuario, "nombre"),
		Cliente:     clienteNombre,
		Fecha:       textoInstante(venta, "creadaEn"),
		Total:       tienda.Dinero(venta, "total"),
		Pagado:      pagado,
		Formato:     tienda.Cadena(sucursal, "formatoImpresion"),
		Items:       []Item{},
		Pagos:       []Pago{},
	}
	recibo.Saldo = recibo.Total.Sub(recibo.Pagado)
	if recibo.Saldo.IsNegative() {
		recibo.Saldo = decimal.Zero
	}

	for _, item := range tienda.Mapas(venta["items"]) {
		pid := tienda.UUID(item, "productoId")
		if pid == uuid.Nil {
			continue
		}
		prod, err := h.db.Leer(r.Context(), "productos", pid.String())
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if prod == nil {
			continue
		}
		recibo.Items = append(recibo.Items, Item{
			Nombre:   tienda.Cadena(prod, "nombre"),
			Unidad:   tienda.Cadena(prod, "unidad"),
			Cantidad: tienda.Dinero(item, "cantidad"),
			Precio:   tienda.Dinero(item, "precioUnitario"),
			Subtotal: tienda.Dinero(item, "subtotal"),
		})
	}
	sort.Slice(recibo.Items, func(i, j int) bool { return recibo.Items[i].Nombre < recibo.Items[j].Nombre })

	for _, f := range pagoFilas {
		recibo.Pagos = append(recibo.Pagos, f.p)
	}
	plataforma.JSON(w, http.StatusOK, recibo)
}
