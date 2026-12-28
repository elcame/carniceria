package auth

import "testing"

func TestDecidirGooglePideAltaSiElCorreoEsNuevo(t *testing.T) {
	decision, err := decidirGoogle(nil)
	if err != nil {
		t.Fatalf("no debía fallar: %v", err)
	}
	if decision != googleAlta {
		t.Fatalf("esperaba alta, obtuvo %s", decision)
	}
}

func TestDecidirGoogleEntraSiEsDueno(t *testing.T) {
	decision, err := decidirGoogle(&usuarioFila{Rol: "dueno", Activo: true})
	if err != nil {
		t.Fatalf("no debía fallar: %v", err)
	}
	if decision != googleSesion {
		t.Fatalf("esperaba sesión, obtuvo %s", decision)
	}
}

func TestDecidirGoogleRechazaCajero(t *testing.T) {
	_, err := decidirGoogle(&usuarioFila{Rol: "cajero", Activo: true})
	if err == nil {
		t.Fatal("el cajero no debe entrar con Google")
	}
}
