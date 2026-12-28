package compras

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
	"github.com/pc/carniceria/internal/inventario"
	"github.com/pc/carniceria/internal/metodospago"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/sucursales"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type Compra struct {
	ID              uuid.UUID       `json:"id"`
	ProveedorID     uuid.UUID       `json:"proveedorId"`
	ProveedorNombre string          `json:"proveedorNombre,omitempty"`
	SucursalID      uuid.UUID       `json:"sucursalId"`
	Total           decimal.Decimal `json:"total"`
	Saldo           decimal.Decimal `json:"saldo"`
	Forma           string          `json:"forma"`
	Estado          string          `json:"estado"`
	CreadaEn        string          `json:"creadaEn"`
}

type Handler struct {
	db      *tienda.Cliente
	aud     *auditoria.Registrador
	metodos *metodospago.Handler
}

type falloHTTP struct {
	codigo  int
	mensaje string
}

func (f falloHTTP) Error() string { return f.mensaje }

func NuevoHandler(db *tienda.Cliente, aud *auditoria.Registrador, metodos *metodospago.Handler) *Handler {
	return &Handler{db: db, aud: aud, metodos: metodos}
}

func (h *Handler) Montar(r chi.Router) {
	verProv := acceso.Entrar(h.db, acceso.Proveedores)
	cambiarInv := acceso.Modificar(h.db, acceso.Inventario)
	cambiarProv := acceso.Modificar(h.db, acceso.Proveedores)
	r.With(cambiarInv).Post("/api/compras", h.crear)
	r.With(verProv).Get("/api/compras", h.listar)
	r.With(cambiarProv).Post("/api/proveedores/{id}/pagos", h.pagar)
}

func (h *Handler) responder(w http.ResponseWriter, err error) {
	var fh falloHTTP
	if errors.As(err, &fh) {
		plataforma.ErrorJSON(w, fh.codigo, fh.mensaje)
		return
	}
	if codigo, mensaje, ok := inventario.CodigoHTTP(err); ok {
		plataforma.ErrorJSON(w, codigo, mensaje)
		return
	}
	plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
}

func parseFecha(texto string) (time.Time, error) {
	texto = strings.TrimSpace(texto)
	if texto == "" {
		return time.Now(), nil
	}
	if t, err := time.ParseInLocation("2006-01-02", texto, time.Local); err == nil {
		ahora := time.Now()
		return time.Date(t.Year(), t.Month(), t.Day(), ahora.Hour(), ahora.Minute(), ahora.Second(), 0, time.Local), nil
	}
	if t, err := time.Parse(time.RFC3339, texto); err == nil {
		return t, nil
	}
	return time.Time{}, errors.New("fecha inválida")
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		SucursalID   uuid.UUID       `json:"sucursalId"`
		ProveedorID  uuid.UUID       `json:"proveedorId"`
		Forma        string          `json:"forma"`
		MetodoPagoID uuid.UUID       `json:"metodoPagoId"`
		Abono        decimal.Decimal `json:"abono"`
		FechaPago    string          `json:"fechaPago"`
		Nota         string          `json:"nota"`
		Lineas       []struct {
			ProductoID    uuid.UUID       `json:"productoId"`
			Cantidad      decimal.Decimal `json:"cantidad"`
			CostoUnitario decimal.Decimal `json:"costoUnitario"`
		} `json:"lineas"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if body.ProveedorID == uuid.Nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "proveedor requerido")
		return
	}
	if !sucursales.PuedeUsarSucursal(r.Context(), h.db, s, body.SucursalID) {
		plataforma.ErrorJSON(w, http.StatusForbidden, "sucursal no permitida")
		return
	}
	lineas := make([]Linea, 0, len(body.Lineas))
	for _, l := range body.Lineas {
		lineas = append(lineas, Linea{ProductoID: l.ProductoID, Cantidad: l.Cantidad, CostoUnitario: l.CostoUnitario})
	}
	total, err := totalCompra(lineas)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	forma := strings.TrimSpace(body.Forma)
	abono := body.Abono
	if forma == "contado" {
		abono = total
	}
	saldo, err := saldoInicial(forma, total, abono)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	var metodo metodospago.Metodo
	if abono.GreaterThan(decimal.Zero) {
		if err := h.metodos.Asegurar(r.Context(), s.CarniceriaID); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		metodo, err = metodospago.CargarUsable(r.Context(), h.db, s.CarniceriaID, body.MetodoPagoID)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
	}
	fechaPago, err := parseFecha(body.FechaPago)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}

	var out Compra
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		prov, err := tienda.TxLeer(tx, h.db.Ref("proveedores", body.ProveedorID.String()))
		if err != nil {
			return err
		}
		if prov == nil || tienda.Cadena(prov, "carniceriaId") != s.CarniceriaID.String() || !tienda.Bool(prov, "activo") {
			return falloHTTP{http.StatusBadRequest, "proveedor inválido"}
		}
		ahora := time.Now()
		compraID := uuid.New()
		nota := strings.TrimSpace(body.Nota)
		nombres := make([]string, 0, len(lineas))
		for _, linea := range lineas {
			res, err := inventario.AplicarIngreso(ctx, tx, h.db, s.CarniceriaID, s.UsuarioID, inventario.LineaIngreso{
				SucursalID:    body.SucursalID,
				ProductoID:    linea.ProductoID,
				ProveedorID:   &body.ProveedorID,
				CompraID:      &compraID,
				Cantidad:      linea.Cantidad,
				CostoUnitario: linea.CostoUnitario,
				Nota:          nota,
			})
			if err != nil {
				return err
			}
			nombres = append(nombres, res.ProdNombre)
		}
		if err := tx.Set(h.db.Ref("compras", compraID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"sucursalId":   body.SucursalID.String(),
			"proveedorId":  body.ProveedorID.String(),
			"usuarioId":    s.UsuarioID.String(),
			"total":        tienda.Texto(total),
			"saldo":        tienda.Texto(saldo),
			"forma":        forma,
			"estado":       "vigente",
			"nota":         nota,
			"creadaEn":     ahora,
		}); err != nil {
			return err
		}
		if abono.GreaterThan(decimal.Zero) {
			if err := tx.Set(h.db.Ref("compraPagos", uuid.New().String()), map[string]any{
				"compraId":     compraID.String(),
				"carniceriaId": s.CarniceriaID.String(),
				"proveedorId":  body.ProveedorID.String(),
				"sucursalId":   body.SucursalID.String(),
				"metodoPagoId": metodo.ID.String(),
				"metodoNombre": metodo.Nombre,
				"monto":        tienda.Texto(abono),
				"fecha":        fechaPago,
				"usuarioId":    s.UsuarioID.String(),
				"creadoEn":     ahora,
			}); err != nil {
				return err
			}
		}
		out = Compra{
			ID:              compraID,
			ProveedorID:     body.ProveedorID,
			ProveedorNombre: tienda.Cadena(prov, "nombre"),
			SucursalID:      body.SucursalID,
			Total:           total,
			Saldo:           saldo,
			Forma:           forma,
			Estado:          estadoCompra(saldo),
			CreadaEn:        tienda.RFC3339(ahora),
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadCompra,
			auditoria.IDPtr(compraID),
			fmt.Sprintf("%s registró una compra a %s por %s", auditoria.NombreActor(s), out.ProveedorNombre, auditoria.FormatearPesos(total)),
			nil,
			map[string]any{
				"proveedor": out.ProveedorNombre,
				"total":     total.String(),
				"saldo":     saldo.String(),
				"forma":     forma,
				"productos": nombres,
			},
		)
		ev.SucursalID = auditoria.IDPtr(body.SucursalID)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		h.responder(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, out)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	docs, err := h.db.Donde(r.Context(), "compras", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	var filtro *uuid.UUID
	if pid := r.URL.Query().Get("proveedorId"); pid != "" {
		id, err := uuid.Parse(pid)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "proveedor inválido")
			return
		}
		filtro = &id
	}
	type fila struct {
		c Compra
		t time.Time
	}
	var filas []fila
	nombres := map[uuid.UUID]string{}
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "estado") != "vigente" {
			continue
		}
		provID := tienda.UUID(m, "proveedorId")
		if filtro != nil && provID != *filtro {
			continue
		}
		nombre := nombres[provID]
		if nombre == "" {
			if pm, err := h.db.Leer(r.Context(), "proveedores", provID.String()); err == nil && pm != nil {
				nombre = tienda.Cadena(pm, "nombre")
				nombres[provID] = nombre
			}
		}
		saldo := tienda.Dinero(m, "saldo")
		creada := tienda.Fecha(m, "creadaEn")
		filas = append(filas, fila{
			c: Compra{
				ID:              tienda.ID(doc),
				ProveedorID:     provID,
				ProveedorNombre: nombre,
				SucursalID:      tienda.UUID(m, "sucursalId"),
				Total:           tienda.Dinero(m, "total"),
				Saldo:           saldo,
				Forma:           tienda.Cadena(m, "forma"),
				Estado:          estadoCompra(saldo),
				CreadaEn:        tienda.RFC3339(creada),
			},
			t: creada,
		})
	}
	sort.Slice(filas, func(i, j int) bool {
		if !filas[i].t.Equal(filas[j].t) {
			return filas[i].t.After(filas[j].t)
		}
		return filas[i].c.ID.String() > filas[j].c.ID.String()
	})
	out := make([]Compra, 0, len(filas))
	for _, f := range filas {
		out = append(out, f.c)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) pagar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	proveedorID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Monto        decimal.Decimal `json:"monto"`
		MetodoPagoID uuid.UUID       `json:"metodoPagoId"`
		Fecha        string          `json:"fecha"`
		CompraID     *uuid.UUID      `json:"compraId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if err := h.metodos.Asegurar(r.Context(), s.CarniceriaID); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	metodo, err := metodospago.CargarUsable(r.Context(), h.db, s.CarniceriaID, body.MetodoPagoID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	fecha, err := parseFecha(body.Fecha)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}

	var saldoRestante decimal.Decimal
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		prov, err := tienda.TxLeer(tx, h.db.Ref("proveedores", proveedorID.String()))
		if err != nil {
			return err
		}
		if prov == nil || tienda.Cadena(prov, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "proveedor no encontrado"}
		}
		docs, err := tienda.TxTodos(tx, h.db.Col("compras").Where("proveedorId", "==", proveedorID.String()))
		if err != nil {
			return err
		}
		var pendientes []Pendiente
		saldos := map[uuid.UUID]decimal.Decimal{}
		sucursalesCompra := map[uuid.UUID]uuid.UUID{}
		for _, doc := range docs {
			m := tienda.Datos(doc)
			if tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
				continue
			}
			if tienda.Cadena(m, "estado") != "vigente" {
				continue
			}
			id := tienda.ID(doc)
			saldo := tienda.Dinero(m, "saldo")
			if saldo.LessThanOrEqual(decimal.Zero) {
				continue
			}
			pendientes = append(pendientes, Pendiente{ID: id, Saldo: saldo, CreadaEn: tienda.Fecha(m, "creadaEn")})
			saldos[id] = saldo
			sucursalesCompra[id] = tienda.UUID(m, "sucursalId")
		}
		aplicados, err := repartirFifo(pendientes, body.Monto, body.CompraID)
		if err != nil {
			return falloHTTP{http.StatusBadRequest, err.Error()}
		}
		ahora := time.Now()
		detalle := make([]map[string]any, 0, len(aplicados))
		for _, ap := range aplicados {
			nuevoSaldo := saldos[ap.CompraID].Sub(ap.Monto)
			if err := tx.Update(h.db.Ref("compras", ap.CompraID.String()), []firestore.Update{
				{Path: "saldo", Value: tienda.Texto(nuevoSaldo)},
			}); err != nil {
				return err
			}
			if err := tx.Set(h.db.Ref("compraPagos", uuid.New().String()), map[string]any{
				"compraId":     ap.CompraID.String(),
				"carniceriaId": s.CarniceriaID.String(),
				"proveedorId":  proveedorID.String(),
				"sucursalId":   sucursalesCompra[ap.CompraID].String(),
				"metodoPagoId": metodo.ID.String(),
				"metodoNombre": metodo.Nombre,
				"monto":        tienda.Texto(ap.Monto),
				"fecha":        fecha,
				"usuarioId":    s.UsuarioID.String(),
				"creadoEn":     ahora,
			}); err != nil {
				return err
			}
			ahora = ahora.Add(time.Nanosecond)
			detalle = append(detalle, map[string]any{
				"compraId": ap.CompraID.String(),
				"monto":    ap.Monto.String(),
			})
			saldos[ap.CompraID] = nuevoSaldo
		}
		saldoRestante = decimal.Zero
		for _, saldo := range saldos {
			saldoRestante = saldoRestante.Add(saldo)
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadPagoProveedor,
			auditoria.IDPtr(proveedorID),
			fmt.Sprintf("%s pagó %s a %s", auditoria.NombreActor(s), auditoria.FormatearPesos(body.Monto), tienda.Cadena(prov, "nombre")),
			nil,
			map[string]any{
				"monto":   body.Monto.String(),
				"metodo":  metodo.Nombre,
				"fecha":   fecha.Format("2006-01-02"),
				"compras": detalle,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		h.responder(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, map[string]any{
		"saldo": saldoRestante,
	})
}

func SaldosPorProveedor(ctx context.Context, db *tienda.Cliente, carniceriaID uuid.UUID) (map[uuid.UUID]decimal.Decimal, error) {
	docs, err := db.Donde(ctx, "compras", "carniceriaId", carniceriaID.String())
	if err != nil {
		return nil, err
	}
	out := map[uuid.UUID]decimal.Decimal{}
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "estado") != "vigente" {
			continue
		}
		saldo := tienda.Dinero(m, "saldo")
		if saldo.LessThanOrEqual(decimal.Zero) {
			continue
		}
		id := tienda.UUID(m, "proveedorId")
		out[id] = out[id].Add(saldo)
	}
	return out, nil
}
