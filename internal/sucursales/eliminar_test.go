package sucursales

import "testing"

func TestPuedeEliminarSucursalVacia(t *testing.T) {
	if err := puedeEliminar(2, false); err != nil {
		t.Fatalf("una sucursal vacía debía poder eliminarse: %v", err)
	}
}

func TestNoEliminaLaUltimaSucursal(t *testing.T) {
	if err := puedeEliminar(1, false); err == nil {
		t.Fatal("no debía eliminar la última sucursal")
	}
}

func TestNoEliminaSucursalConMovimientos(t *testing.T) {
	if err := puedeEliminar(3, true); err == nil {
		t.Fatal("no debía eliminar una sucursal con movimientos")
	}
}
