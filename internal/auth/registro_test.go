package auth

import "testing"

func TestValidarRegistroAceptaAltaCorta(t *testing.T) {
	err := validarRegistro(RegistroRequest{
		Nombre:           "Ana",
		Email:            "ana@example.com",
		Password:         "secreto",
		CarniceriaNombre: "La 80",
	})
	if err != nil {
		t.Fatalf("el alta corta debía aceptarse: %v", err)
	}
}

func TestValidarRegistroExigeNombreDelNegocio(t *testing.T) {
	err := validarRegistro(RegistroRequest{
		Nombre:   "Ana",
		Email:    "ana@example.com",
		Password: "secreto",
	})
	if err == nil {
		t.Fatal("debía exigir el nombre de la carnicería")
	}
}
