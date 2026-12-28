package clientes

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

type Cliente struct {
	ID        uuid.UUID       `json:"id"`
	Nombre    string          `json:"nombre"`
	Telefono  string          `json:"telefono"`
	Documento string          `json:"documento"`
	Saldo     decimal.Decimal `json:"saldo"`
}

type Compra struct {
	VentaID     uuid.UUID       `json:"ventaId"`
	Consecutivo int64           `json:"consecutivo"`
	Total       decimal.Decimal `json:"total"`
	Saldo       decimal.Decimal `json:"saldo"`
	Estado      string          `json:"estado"`
	CreadaEn    string          `json:"creadaEn"`
	SucursalID  uuid.UUID       `json:"sucursalId"`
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
	ver := acceso.Entrar(h.db, acceso.Clientes)
	cambiar := acceso.Modificar(h.db, acceso.Clientes)
	r.With(ver).Get("/api/clientes", h.listar)
	r.With(cambiar).Post("/api/clientes", h.crear)
	r.With(ver).Get("/api/clientes/{id}", h.obtener)
	r.With(ver).Get("/api/clientes/{id}/compras", h.compras)
	r.With(cambiar).Post("/api/clientes/{id}/abonos", h.abonar)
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

func contieneFold(valor, q string) bool {
	return strings.Contains(strings.ToLower(valor), strings.ToLower(q))
}

func (h *Handler) pagadoDeVenta(ctx context.Context, ventaID uuid.UUID) (decimal.Decimal, error) {
	docs, err := h.db.Donde(ctx, "ventaPagos", "ventaId", ventaID.String())
	if err != nil {
		return decimal.Zero, err
	}
	total := decimal.Zero
	for _, doc := range docs {
		total = total.Add(tienda.Dinero(tienda.Datos(doc), "monto"))
	}
	return total, nil
}

func (h *Handler) saldoCliente(ctx context.Context, clienteID, carniceriaID uuid.UUID, filtrarCarniceria bool) (decimal.Decimal, error) {
	docs, err := h.db.Donde(ctx, "ventas", "clienteId", clienteID.String())
	if err != nil {
		return decimal.Zero, err
	}
	saldo := decimal.Zero
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if filtrarCarniceria && tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
			continue
		}
		if tienda.Cadena(m, "estado") != "vigente" {
			continue
		}
		pagado, err := h.pagadoDeVenta(ctx, tienda.ID(doc))
		if err != nil {
			return decimal.Zero, err
		}
		pendiente := tienda.Dinero(m, "total").Sub(pagado)
		if pendiente.GreaterThan(decimal.Zero) {
			saldo = saldo.Add(pendiente)
		}
	}
	return saldo, nil
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	docs, err := h.db.Donde(r.Context(), "clientes", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]Cliente, 0)
	for _, doc := range docs {
		m := tienda.Datos(doc)
		c := Cliente{
			ID:        tienda.ID(doc),
			Nombre:    tienda.Cadena(m, "nombre"),
			Telefono:  tienda.Cadena(m, "telefono"),
			Documento: tienda.Cadena(m, "documento"),
		}
		if q != "" && !contieneFold(c.Nombre, q) && !contieneFold(c.Telefono, q) && !contieneFold(c.Documento, q) {
			continue
		}
		saldo, err := h.saldoCliente(r.Context(), c.ID, s.CarniceriaID, true)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		c.Saldo = saldo
		out = append(out, c)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Nombre < out[j].Nombre })
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body Cliente
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if strings.TrimSpace(body.Nombre) == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	body.ID = uuid.New()
	body.Nombre = strings.TrimSpace(body.Nombre)
	body.Telefono = strings.TrimSpace(body.Telefono)
	body.Documento = strings.TrimSpace(body.Documento)
	body.Saldo = decimal.Zero
	err := h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Set(h.db.Ref("clientes", body.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"nombre":       body.Nombre,
			"telefono":     body.Telefono,
			"documento":    body.Documento,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadCliente,
			auditoria.IDPtr(body.ID),
			fmt.Sprintf("%s creó el cliente %s", auditoria.NombreActor(s), body.Nombre),
			nil,
			map[string]any{
				"nombre":    body.Nombre,
				"telefono":  body.Telefono,
				"documento": body.Documento,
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

func (h *Handler) obtener(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	m, err := h.db.Leer(r.Context(), "clientes", id.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
		plataforma.ErrorJSON(w, http.StatusNotFound, "cliente no encontrado")
		return
	}
	saldo, err := h.saldoCliente(r.Context(), id, s.CarniceriaID, false)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, Cliente{
		ID: id, Nombre: tienda.Cadena(m, "nombre"), Telefono: tienda.Cadena(m, "telefono"),
		Documento: tienda.Cadena(m, "documento"), Saldo: saldo,
	})
}

func (h *Handler) compras(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	docs, err := h.db.Donde(r.Context(), "ventas", "carniceriaId", s.CarniceriaID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	type fila struct {
		c Compra
		t time.Time
	}
	var filas []fila
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.UUID(m, "clienteId") != id {
			continue
		}
		estado := tienda.Cadena(m, "estado")
		total := tienda.Dinero(m, "total")
		saldo := decimal.Zero
		if estado == "vigente" {
			pagado, err := h.pagadoDeVenta(r.Context(), tienda.ID(doc))
			if err != nil {
				plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
				return
			}
			saldo = total.Sub(pagado)
			if saldo.IsNegative() {
				saldo = decimal.Zero
			}
		}
		filas = append(filas, fila{
			c: Compra{
				VentaID: tienda.ID(doc), Consecutivo: tienda.Entero64(m, "consecutivo"),
				Total: total, Saldo: saldo, Estado: estado,
				CreadaEn: textoFecha(m, "creadaEn"), SucursalID: tienda.UUID(m, "sucursalId"),
			},
			t: tienda.Fecha(m, "creadaEn"),
		})
	}
	sort.Slice(filas, func(i, j int) bool {
		if !filas[i].t.Equal(filas[j].t) {
			return filas[i].t.After(filas[j].t)
		}
		return filas[i].c.VentaID.String() > filas[j].c.VentaID.String()
	})
	if len(filas) > 100 {
		filas = filas[:100]
	}
	var out []Compra
	for _, f := range filas {
		out = append(out, f.c)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

type abonoReq struct {
	Monto   decimal.Decimal `json:"monto"`
	Medio   string          `json:"medio"`
	VentaID *uuid.UUID      `json:"ventaId"`
}

func (h *Handler) abonar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	clienteID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var req abonoReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if req.Monto.LessThanOrEqual(decimal.Zero) {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "el abono debe ser mayor a 0")
		return
	}
	switch req.Medio {
	case "efectivo", "nequi", "transferencia":
	default:
		plataforma.ErrorJSON(w, http.StatusBadRequest, "medio inválido")
		return
	}

	var disponible decimal.Decimal
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		disponible = decimal.Zero
		cm, err := tienda.TxLeer(tx, h.db.Ref("clientes", clienteID.String()))
		if err != nil {
			return err
		}
		if cm == nil || tienda.Cadena(cm, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "cliente no encontrado"}
		}
		nombre := tienda.Cadena(cm, "nombre")

		docs, err := tienda.TxTodos(tx, h.db.Col("ventas").Where("clienteId", "==", clienteID.String()))
		if err != nil {
			return err
		}
		type pendiente struct {
			ID          uuid.UUID
			Consecutivo int64
			SucursalID  uuid.UUID
			Saldo       decimal.Decimal
			CreadaEn    time.Time
		}
		var cuentas []pendiente
		for _, doc := range docs {
			m := tienda.Datos(doc)
			if tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
				continue
			}
			if tienda.Cadena(m, "estado") != "vigente" {
				continue
			}
			vid := tienda.ID(doc)
			if req.VentaID != nil && vid != *req.VentaID {
				continue
			}
			pagos, err := tienda.TxTodos(tx, h.db.Col("ventaPagos").Where("ventaId", "==", vid.String()))
			if err != nil {
				return err
			}
			pagado := decimal.Zero
			for _, p := range pagos {
				pagado = pagado.Add(tienda.Dinero(tienda.Datos(p), "monto"))
			}
			saldo := tienda.Dinero(m, "total").Sub(pagado)
			if saldo.GreaterThan(decimal.Zero) {
				cuentas = append(cuentas, pendiente{
					ID: vid, Consecutivo: tienda.Entero64(m, "consecutivo"),
					SucursalID: tienda.UUID(m, "sucursalId"), Saldo: saldo,
					CreadaEn: tienda.Fecha(m, "creadaEn"),
				})
			}
		}
		sort.Slice(cuentas, func(i, j int) bool {
			if !cuentas[i].CreadaEn.Equal(cuentas[j].CreadaEn) {
				return cuentas[i].CreadaEn.Before(cuentas[j].CreadaEn)
			}
			return cuentas[i].ID.String() < cuentas[j].ID.String()
		})
		if req.VentaID != nil && len(cuentas) == 0 {
			return falloHTTP{http.StatusBadRequest, "esa compra no tiene saldo"}
		}

		var enSucursal []pendiente
		for _, c := range cuentas {
			if c.SucursalID == s.SucursalActiva {
				enSucursal = append(enSucursal, c)
			}
		}
		if len(enSucursal) == 0 {
			return falloHTTP{http.StatusBadRequest, "esa deuda es de otra sucursal. Cámbiela arriba para abonar"}
		}
		disponible = decimal.Zero
		for _, c := range enSucursal {
			disponible = disponible.Add(c.Saldo)
		}
		if req.Monto.GreaterThan(disponible) {
			return falloHTTP{http.StatusBadRequest, "el abono supera lo que debe en esta sucursal"}
		}

		resta := req.Monto
		aplicados := make([]map[string]any, 0)
		ahora := time.Now()
		for _, c := range enSucursal {
			if resta.LessThanOrEqual(decimal.Zero) {
				break
			}
			toma := resta
			if toma.GreaterThan(c.Saldo) {
				toma = c.Saldo
			}
			pid := uuid.New()
			if err := tx.Set(h.db.Ref("ventaPagos", pid.String()), map[string]any{
				"ventaId":      c.ID.String(),
				"carniceriaId": s.CarniceriaID.String(),
				"medio":        req.Medio,
				"monto":        tienda.Texto(toma),
				"usuarioId":    s.UsuarioID.String(),
				"creadoEn":     ahora,
			}); err != nil {
				return err
			}
			ahora = ahora.Add(time.Nanosecond)
			aplicados = append(aplicados, map[string]any{
				"ventaId":     c.ID.String(),
				"consecutivo": c.Consecutivo,
				"monto":       toma.String(),
			})
			resta = resta.Sub(toma)
		}

		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadCliente,
			auditoria.IDPtr(clienteID),
			fmt.Sprintf("%s abonó %s a %s", auditoria.NombreActor(s), auditoria.FormatearPesos(req.Monto), nombre),
			nil,
			map[string]any{
				"monto":  req.Monto.String(),
				"medio":  req.Medio,
				"ventas": aplicados,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderFallo(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, map[string]any{
		"abonado": req.Monto,
		"saldo":   disponible.Sub(req.Monto),
	})
}
