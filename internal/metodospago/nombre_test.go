package metodospago

import "testing"

func TestValidarNombreExigeTexto(t *testing.T) {
	if _, err := validarNombre("  "); err == nil {
		t.Fatal("debía exigir el nombre del método")
	}
}

func TestValidarNombreLimpiaEspacios(t *testing.T) {
	nombre, err := validarNombre("  Nequi  ")
	if err != nil {
		t.Fatalf("no debía fallar: %v", err)
	}
	if nombre != "Nequi" {
		t.Fatalf("nombre = %q", nombre)
	}
}

func TestNombresIniciales(t *testing.T) {
	nombres := nombresIniciales()
	if len(nombres) != 3 || nombres[0] != "Efectivo" || nombres[1] != "Nequi" || nombres[2] != "Transferencia" {
		t.Fatalf("iniciales = %v", nombres)
	}
}

func TestMetodoInactivoNoSeUsa(t *testing.T) {
	if metodoUsable(false) {
		t.Fatal("un método inactivo no debía poder usarse")
	}
	if !metodoUsable(true) {
		t.Fatal("un método activo debía poder usarse")
	}
}
