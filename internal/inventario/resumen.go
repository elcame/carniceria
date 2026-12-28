package inventario

import (
	"context"
	"net/http"
	"sort"
	"time"

	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type TopProducto struct {
	ProductoID     uuid.UUID       `json:"productoId"`
	ProductoNombre string          `json:"productoNombre"`
	Cantidad       decimal.Decimal `json:"cantidad"`
	Monto          decimal.Decimal `json:"monto"`
}

type TopProveedor struct {
	ProveedorID     uuid.UUID       `json:"proveedorId"`
	ProveedorNombre string          `json:"proveedorNombre"`
	Monto           decimal.Decimal `json:"monto"`
}

type ResumenEntradas struct {
	Año            int             `json:"año"`
	Mes            int             `json:"mes"`
	InversionTotal decimal.Decimal `json:"inversionTotal"`
	TopCantidad    *TopProducto    `json:"topCantidad"`
	TopMonto       *TopProducto    `json:"topMonto"`
	TopProveedor   *TopProveedor   `json:"topProveedor"`
}

type entradaMes struct {
	ProductoID    uuid.UUID
	ProveedorID   *uuid.UUID
	Cantidad      decimal.Decimal
	CostoUnitario decimal.Decimal
}

func (h *Handler) resumenEntradas(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	año, mes, err := ParseAñoMes(r.URL.Query())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	desde, hasta, err := RangoMes(año, mes)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}

	entradas, err := h.entradasDelMes(r.Context(), s.CarniceriaID, desde, hasta)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	res := ResumenEntradas{Año: año, Mes: mes, InversionTotal: decimal.Zero}
	for _, e := range entradas {
		res.InversionTotal = res.InversionTotal.Add(e.Cantidad.Mul(e.CostoUnitario))
	}

	res.TopCantidad, err = h.topProducto(r.Context(), entradas, true)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	res.TopMonto, err = h.topProducto(r.Context(), entradas, false)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	res.TopProveedor, err = h.topProveedor(r.Context(), entradas)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	plataforma.JSON(w, http.StatusOK, res)
}

func (h *Handler) entradasDelMes(ctx context.Context, carniceriaID uuid.UUID, desde, hasta time.Time) ([]entradaMes, error) {
	docs, err := h.db.Donde(ctx, "entradas", "carniceriaId", carniceriaID.String())
	if err != nil {
		return nil, err
	}
	var out []entradaMes
	for _, doc := range docs {
		m := tienda.Datos(doc)
		creada := tienda.Fecha(m, "creadaEn")
		if creada.Before(desde) || !creada.Before(hasta) {
			continue
		}
		out = append(out, entradaMes{
			ProductoID:    tienda.UUID(m, "productoId"),
			ProveedorID:   tienda.UUIDPtr(m, "proveedorId"),
			Cantidad:      tienda.Dinero(m, "cantidad"),
			CostoUnitario: tienda.Dinero(m, "costoUnitario"),
		})
	}
	return out, nil
}

func (h *Handler) topProducto(ctx context.Context, entradas []entradaMes, porCantidad bool) (*TopProducto, error) {
	type acum struct {
		t TopProducto
	}
	porID := map[uuid.UUID]*acum{}
	nombres := map[uuid.UUID]string{}
	existe := map[uuid.UUID]bool{}
	for _, e := range entradas {
		nombre, ok, err := h.nombreDoc(ctx, "productos", e.ProductoID, nombres, existe)
		if err != nil {
			return nil, err
		}
		if !ok {
			continue
		}
		a, found := porID[e.ProductoID]
		if !found {
			a = &acum{t: TopProducto{ProductoID: e.ProductoID, ProductoNombre: nombre}}
			porID[e.ProductoID] = a
		}
		a.t.Cantidad = a.t.Cantidad.Add(e.Cantidad)
		a.t.Monto = a.t.Monto.Add(e.Cantidad.Mul(e.CostoUnitario))
	}
	if len(porID) == 0 {
		return nil, nil
	}
	lista := make([]TopProducto, 0, len(porID))
	for _, a := range porID {
		lista = append(lista, a.t)
	}
	sort.Slice(lista, func(i, j int) bool {
		if porCantidad {
			if !lista[i].Cantidad.Equal(lista[j].Cantidad) {
				return lista[i].Cantidad.GreaterThan(lista[j].Cantidad)
			}
		} else if !lista[i].Monto.Equal(lista[j].Monto) {
			return lista[i].Monto.GreaterThan(lista[j].Monto)
		}
		if lista[i].ProductoNombre != lista[j].ProductoNombre {
			return lista[i].ProductoNombre < lista[j].ProductoNombre
		}
		return lista[i].ProductoID.String() < lista[j].ProductoID.String()
	})
	top := lista[0]
	return &top, nil
}

func (h *Handler) topProveedor(ctx context.Context, entradas []entradaMes) (*TopProveedor, error) {
	porID := map[uuid.UUID]*TopProveedor{}
	nombres := map[uuid.UUID]string{}
	existe := map[uuid.UUID]bool{}
	for _, e := range entradas {
		if e.ProveedorID == nil {
			continue
		}
		nombre, ok, err := h.nombreDoc(ctx, "proveedores", *e.ProveedorID, nombres, existe)
		if err != nil {
			return nil, err
		}
		if !ok {
			continue
		}
		t, found := porID[*e.ProveedorID]
		if !found {
			t = &TopProveedor{ProveedorID: *e.ProveedorID, ProveedorNombre: nombre}
			porID[*e.ProveedorID] = t
		}
		t.Monto = t.Monto.Add(e.Cantidad.Mul(e.CostoUnitario))
	}
	if len(porID) == 0 {
		return nil, nil
	}
	lista := make([]TopProveedor, 0, len(porID))
	for _, t := range porID {
		lista = append(lista, *t)
	}
	sort.Slice(lista, func(i, j int) bool {
		if !lista[i].Monto.Equal(lista[j].Monto) {
			return lista[i].Monto.GreaterThan(lista[j].Monto)
		}
		if lista[i].ProveedorNombre != lista[j].ProveedorNombre {
			return lista[i].ProveedorNombre < lista[j].ProveedorNombre
		}
		return lista[i].ProveedorID.String() < lista[j].ProveedorID.String()
	})
	top := lista[0]
	return &top, nil
}
