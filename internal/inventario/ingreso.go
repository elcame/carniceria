package inventario

import (
	"context"
	"time"

	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type LineaIngreso struct {
	SucursalID    uuid.UUID
	ProductoID    uuid.UUID
	ProveedorID   *uuid.UUID
	CompraID      *uuid.UUID
	Cantidad      decimal.Decimal
	CostoUnitario decimal.Decimal
	Nota          string
}

type ResultadoIngreso struct {
	Entrada     Entrada
	ProdNombre  string
	ProdUnidad  string
	ProvNombre  string
	CantActual  decimal.Decimal
	CostoActual decimal.Decimal
	NuevaCant   decimal.Decimal
	NuevoCosto  decimal.Decimal
}

func AplicarIngreso(ctx context.Context, tx *firestore.Transaction, db *tienda.Cliente, carniceriaID, usuarioID uuid.UUID, linea LineaIngreso) (ResultadoIngreso, error) {
	prod, err := tienda.TxLeer(tx, db.Ref("productos", linea.ProductoID.String()))
	if err != nil {
		return ResultadoIngreso{}, err
	}
	if prod == nil || tienda.Cadena(prod, "carniceriaId") != carniceriaID.String() || !tienda.Bool(prod, "activo") {
		return ResultadoIngreso{}, errorHTTP{http.StatusBadRequest, "producto inválido"}
	}
	res := ResultadoIngreso{
		ProdNombre: tienda.Cadena(prod, "nombre"),
		ProdUnidad: tienda.Cadena(prod, "unidad"),
	}
	if linea.ProveedorID != nil {
		prov, err := tienda.TxLeer(tx, db.Ref("proveedores", linea.ProveedorID.String()))
		if err != nil {
			return ResultadoIngreso{}, err
		}
		if prov == nil || tienda.Cadena(prov, "carniceriaId") != carniceriaID.String() || !tienda.Bool(prov, "activo") {
			return ResultadoIngreso{}, errorHTTP{http.StatusBadRequest, "proveedor inválido"}
		}
		res.ProvNombre = tienda.Cadena(prov, "nombre")
	}

	exRef := db.Ref("existencias", tienda.ClavePar(linea.SucursalID, linea.ProductoID))
	ex, err := tienda.TxLeer(tx, exRef)
	if err != nil {
		return ResultadoIngreso{}, err
	}
	if ex != nil {
		res.CantActual = tienda.Dinero(ex, "cantidad")
		res.CostoActual = tienda.Dinero(ex, "costoPromedio")
	}
	res.NuevaCant, res.NuevoCosto = nuevoStock(res.CantActual, res.CostoActual, linea.Cantidad, linea.CostoUnitario)
	if err := tx.Set(exRef, map[string]any{
		"sucursalId":    linea.SucursalID.String(),
		"productoId":    linea.ProductoID.String(),
		"cantidad":      tienda.Texto(res.NuevaCant),
		"costoPromedio": tienda.Texto(res.NuevoCosto),
	}); err != nil {
		return ResultadoIngreso{}, err
	}

	ahora := time.Now()
	res.Entrada = Entrada{
		ID:            uuid.New(),
		SucursalID:    linea.SucursalID,
		ProductoID:    linea.ProductoID,
		ProveedorID:   linea.ProveedorID,
		Cantidad:      linea.Cantidad,
		CostoUnitario: linea.CostoUnitario,
		Nota:          linea.Nota,
		CreadaEn:      tienda.RFC3339(ahora),
	}
	res.Entrada.Monto = linea.Cantidad.Mul(linea.CostoUnitario)
	doc := map[string]any{
		"carniceriaId":  carniceriaID.String(),
		"sucursalId":    linea.SucursalID.String(),
		"productoId":    linea.ProductoID.String(),
		"usuarioId":     usuarioID.String(),
		"cantidad":      tienda.Texto(linea.Cantidad),
		"costoUnitario": tienda.Texto(linea.CostoUnitario),
		"nota":          linea.Nota,
		"creadaEn":      ahora,
	}
	if linea.ProveedorID != nil {
		doc["proveedorId"] = linea.ProveedorID.String()
	}
	if linea.CompraID != nil {
		doc["compraId"] = linea.CompraID.String()
	}
	if err := tx.Set(db.Ref("entradas", res.Entrada.ID.String()), doc); err != nil {
		return ResultadoIngreso{}, err
	}
	return res, nil
}
