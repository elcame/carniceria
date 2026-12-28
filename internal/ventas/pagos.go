package ventas

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type PagoReq struct {
	Medio string          `json:"medio"`
	Monto decimal.Decimal `json:"monto"`
}

type PagoVista struct {
	ID       uuid.UUID       `json:"id"`
	Medio    string          `json:"medio"`
	Monto    decimal.Decimal `json:"monto"`
	CreadoEn string          `json:"creadoEn"`
}

type RegistrarPagosReq struct {
	Pagos []PagoReq `json:"pagos"`
}

func medioValido(m string) bool {
	return m == "efectivo" || m == "nequi" || m == "transferencia"
}

func sumarMontos(pagos []PagoReq) (decimal.Decimal, error) {
	suma := decimal.Zero
	for _, p := range pagos {
		if !medioValido(p.Medio) {
			return decimal.Zero, fmt.Errorf("medio inválido")
		}
		if p.Monto.LessThanOrEqual(decimal.Zero) {
			return decimal.Zero, fmt.Errorf("monto debe ser mayor a 0")
		}
		suma = suma.Add(p.Monto)
	}
	return suma, nil
}

func excedeSaldo(suma, saldo decimal.Decimal) bool {
	return suma.GreaterThan(saldo)
}

func pagadoDeVentaTx(tx *firestore.Transaction, db *tienda.Cliente, ventaID uuid.UUID) (decimal.Decimal, error) {
	docs, err := tienda.TxTodos(tx, db.Col("ventaPagos").Where("ventaId", "==", ventaID.String()))
	if err != nil {
		return decimal.Zero, err
	}
	return sumarPagos(docs), nil
}

func (h *Handler) pagadoDeVenta(ctx context.Context, ventaID uuid.UUID) (decimal.Decimal, error) {
	docs, err := h.pagosDeVenta(ctx, ventaID)
	if err != nil {
		return decimal.Zero, err
	}
	return sumarPagos(docs), nil
}

func (h *Handler) registrarPagos(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var req RegistrarPagosReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if len(req.Pagos) == 0 {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "agregue al menos un pago")
		return
	}
	sumaNueva, err := sumarMontos(req.Pagos)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}

	var (
		pagadoFinal decimal.Decimal
		saldoFinal  decimal.Decimal
		pagos       []PagoVista
	)
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		pagadoFinal = decimal.Zero
		saldoFinal = decimal.Zero
		pagos = nil

		m, err := tienda.TxLeer(tx, h.db.Ref("ventas", id.String()))
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "venta no encontrada"}
		}
		estado := tienda.Cadena(m, "estado")
		total := tienda.Dinero(m, "total")
		clienteID := tienda.UUIDPtr(m, "clienteId")
		sucursalID := tienda.UUID(m, "sucursalId")
		if estado == "anulada" {
			return falloHTTP{http.StatusBadRequest, "la venta está anulada"}
		}
		if sucursalID != s.SucursalActiva {
			return falloHTTP{http.StatusBadRequest, "debe usar la sucursal de la venta"}
		}

		pagadoActual, err := pagadoDeVentaTx(tx, h.db, id)
		if err != nil {
			return err
		}
		saldo := total.Sub(pagadoActual)
		if excedeSaldo(sumaNueva, saldo) {
			return falloHTTP{http.StatusBadRequest, "el pago supera el saldo"}
		}

		pagadoFinal = pagadoActual.Add(sumaNueva)
		saldoFinal = total.Sub(pagadoFinal)
		if saldoFinal.GreaterThan(decimal.Zero) && clienteID == nil {
			return falloHTTP{http.StatusBadRequest, "cliente requerido cuando queda saldo"}
		}

		pagos = make([]PagoVista, 0, len(req.Pagos))
		ahora := time.Now()
		for _, p := range req.Pagos {
			pid := uuid.New()
			creado := ahora
			if err := tx.Set(h.db.Ref("ventaPagos", pid.String()), map[string]any{
				"ventaId":      id.String(),
				"carniceriaId": s.CarniceriaID.String(),
				"medio":        p.Medio,
				"monto":        tienda.Texto(p.Monto),
				"usuarioId":    s.UsuarioID.String(),
				"creadoEn":     creado,
			}); err != nil {
				return err
			}
			pagos = append(pagos, PagoVista{
				ID: pid, Medio: p.Medio, Monto: p.Monto, CreadoEn: creado.Format(time.RFC3339),
			})
			ahora = ahora.Add(time.Nanosecond)
		}

		lineasAud := make([]map[string]any, 0, len(pagos))
		for _, p := range pagos {
			lineasAud = append(lineasAud, map[string]any{
				"medio": p.Medio,
				"monto": p.Monto.String(),
			})
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadVenta,
			auditoria.IDPtr(id),
			fmt.Sprintf("%s registró pagos por %s en la venta", auditoria.NombreActor(s), auditoria.FormatearPesos(sumaNueva)),
			nil,
			map[string]any{
				"pagado": pagadoFinal.String(),
				"saldo":  saldoFinal.String(),
				"pagos":  lineasAud,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderFallo(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, map[string]any{
		"pagado": pagadoFinal,
		"saldo":  saldoFinal,
		"pagos":  pagos,
	})
}
