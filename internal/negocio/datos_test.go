package negocio

import "testing"

func TestValidarDatosExigeNombre(t *testing.T) {
	_, err := validarDatos(Datos{Nombre: "  "})
	if err == nil {
		t.Fatal("debía exigir el nombre del negocio")
	}
}

func TestValidarDatosLimpiaEspacios(t *testing.T) {
	datos, err := validarDatos(Datos{
		Nombre:    "  La 80 ",
		NIT:       " 900 ",
		Telefono:  " 300 ",
		Direccion: " Calle 1 ",
	})
	if err != nil {
		t.Fatalf("no debía fallar: %v", err)
	}
	if datos.Nombre != "La 80" || datos.NIT != "900" || datos.Telefono != "300" || datos.Direccion != "Calle 1" {
		t.Fatalf("datos sin limpiar: %+v", datos)
	}
}
