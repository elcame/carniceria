package auditoria

import (
	"fmt"
	"reflect"
	"strings"

	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

const (
	AccionCrear     = "crear"
	AccionModificar = "modificar"
	AccionEliminar  = "eliminar"
	AccionAnular    = "anular"
)

const (
	EntidadProducto      = "producto"
	EntidadEntrada       = "entrada"
	EntidadVenta         = "venta"
	EntidadPreparacion   = "preparacion"
	EntidadCliente       = "cliente"
	EntidadGasto         = "gasto"
	EntidadProveedor     = "proveedor"
	EntidadPersonal      = "personal"
	EntidadRolPersonal   = "rol_personal"
	EntidadPagoPersonal  = "pago_personal"
	EntidadSucursal      = "sucursal"
	EntidadCajero        = "cajero"
	EntidadNegocio       = "negocio"
	EntidadCompra        = "compra"
	EntidadPagoProveedor = "pago_proveedor"
	EntidadMetodoPago    = "metodo_pago"
)

type Evento struct {
	CarniceriaID uuid.UUID
	SucursalID   *uuid.UUID
	UsuarioID    uuid.UUID
	Rol          string
	Accion       string
	Entidad      string
	EntidadID    *uuid.UUID
	Resumen      string
	Anterior     any
	Nuevo        any
}

func IDPtr(id uuid.UUID) *uuid.UUID {
	if id == uuid.Nil {
		return nil
	}
	copia := id
	return &copia
}

func DesdeSesion(
	s plataforma.Sesion,
	accion, entidad string,
	entidadID *uuid.UUID,
	resumen string,
	anterior, nuevo any,
) Evento {
	return Evento{
		CarniceriaID: s.CarniceriaID,
		SucursalID:   IDPtr(s.SucursalActiva),
		UsuarioID:    s.UsuarioID,
		Rol:          s.Rol,
		Accion:       accion,
		Entidad:      entidad,
		EntidadID:    entidadID,
		Resumen:      resumen,
		Anterior:     anterior,
		Nuevo:        nuevo,
	}
}

// CamposCambiados compara dos mapas de estado y devuelve únicamente las claves
// cuyos valores difieren, junto con un booleano indicando si hubo cambios.
func CamposCambiados(antes, despues map[string]any) (anterior, nuevo map[string]any, hayCambios bool) {
	claves := make(map[string]struct{}, len(antes)+len(despues))
	for k := range antes {
		claves[k] = struct{}{}
	}
	for k := range despues {
		claves[k] = struct{}{}
	}

	ant := map[string]any{}
	nvo := map[string]any{}
	for k := range claves {
		va, okA := antes[k]
		vd, okD := despues[k]
		if okA == okD && valoresIguales(va, vd) {
			continue
		}
		if okA {
			ant[k] = normalizarValor(va)
		}
		if okD {
			nvo[k] = normalizarValor(vd)
		}
	}

	if len(ant) == 0 && len(nvo) == 0 {
		return nil, nil, false
	}
	return ant, nvo, true
}

func valoresIguales(a, b any) bool {
	a = derefNil(a)
	b = derefNil(b)
	if a == nil && b == nil {
		return true
	}
	if a == nil || b == nil {
		return false
	}
	if da, okA := aDecimal(a); okA {
		if db, okB := aDecimal(b); okB {
			return da.Equal(db)
		}
	}
	if ua, okA := aUUID(a); okA {
		if ub, okB := aUUID(b); okB {
			return ua == ub
		}
	}
	return reflect.DeepEqual(a, b)
}

func derefNil(v any) any {
	if v == nil {
		return nil
	}
	rv := reflect.ValueOf(v)
	if rv.Kind() == reflect.Pointer {
		if rv.IsNil() {
			return nil
		}
		return rv.Elem().Interface()
	}
	return v
}

func normalizarValor(v any) any {
	v = derefNil(v)
	if v == nil {
		return nil
	}
	if d, ok := v.(decimal.Decimal); ok {
		return d.String()
	}
	if u, ok := v.(uuid.UUID); ok {
		return u.String()
	}
	return v
}

func aDecimal(v any) (decimal.Decimal, bool) {
	switch x := v.(type) {
	case decimal.Decimal:
		return x, true
	case *decimal.Decimal:
		if x == nil {
			return decimal.Zero, false
		}
		return *x, true
	default:
		return decimal.Zero, false
	}
}

func aUUID(v any) (uuid.UUID, bool) {
	switch x := v.(type) {
	case uuid.UUID:
		return x, true
	case *uuid.UUID:
		if x == nil {
			return uuid.Nil, false
		}
		return *x, true
	default:
		return uuid.Nil, false
	}
}

// FormatearPesos formatea un monto en pesos colombianos con separador de miles (ej. "$18.000").
func FormatearPesos(d decimal.Decimal) string {
	neg := d.IsNegative()
	abs := d.Abs().Round(0)
	s := abs.String()
	var partes []string
	for len(s) > 3 {
		partes = append([]string{s[len(s)-3:]}, partes...)
		s = s[:len(s)-3]
	}
	partes = append([]string{s}, partes...)
	res := "$" + strings.Join(partes, ".")
	if neg {
		return "-" + res
	}
	return res
}

// FormatearCantidad formatea una cantidad sin ceros decimales innecesarios.
func FormatearCantidad(d decimal.Decimal) string {
	s := d.String()
	if strings.Contains(s, ".") {
		s = strings.TrimRight(s, "0")
		s = strings.TrimRight(s, ".")
	}
	return s
}

func NombreActor(s plataforma.Sesion) string {
	n := strings.TrimSpace(s.Nombre)
	if n == "" {
		return fmt.Sprintf("Usuario (%s)", s.Rol)
	}
	return n
}
