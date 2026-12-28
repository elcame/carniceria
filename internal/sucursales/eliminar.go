package sucursales

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/tienda"
)

var coleccionesDeSucursal = []string{
	"existencias",
	"entradas",
	"ventas",
	"preparaciones",
	"gastos",
	"personal",
	"usuarioSucursales",
	"compras",
}

func puedeEliminar(total int, tieneUso bool) error {
	if total <= 1 {
		return errors.New("debe quedar al menos una sucursal")
	}
	if tieneUso {
		return errors.New("esta sucursal ya tiene ventas, inventario o nómina; desactívela en lugar de eliminarla")
	}
	return nil
}

func (h *Handler) tieneUso(ctx context.Context, sucursalID uuid.UUID) (bool, error) {
	for _, col := range coleccionesDeSucursal {
		docs, err := h.db.Donde(ctx, col, "sucursalId", sucursalID.String())
		if err != nil {
			return false, err
		}
		if len(docs) > 0 {
			return true, nil
		}
	}
	return false, nil
}

func (h *Handler) otraSucursal(ctx context.Context, carniceriaID, excepto uuid.UUID) (uuid.UUID, error) {
	docs, err := h.db.Donde(ctx, "sucursales", "carniceriaId", carniceriaID.String())
	if err != nil {
		return uuid.Nil, err
	}
	for _, doc := range docs {
		id := tienda.ID(doc)
		if id != excepto && tienda.Bool(tienda.Datos(doc), "activa") {
			return id, nil
		}
	}
	for _, doc := range docs {
		id := tienda.ID(doc)
		if id != excepto {
			return id, nil
		}
	}
	return uuid.Nil, errors.New("debe quedar al menos una sucursal")
}
