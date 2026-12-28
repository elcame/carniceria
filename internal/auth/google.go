package auth

import (
	"errors"
	"strings"
)

const (
	googleSesion = "sesion"
	googleAlta   = "alta"
)

func decidirGoogle(u *usuarioFila) (string, error) {
	if u == nil {
		return googleAlta, nil
	}
	if !u.Activo {
		return "", errors.New("esa cuenta está inactiva")
	}
	if u.Rol != "dueno" {
		return "", errors.New("el cajero entra con correo y contraseña")
	}
	return googleSesion, nil
}

func nombreGoogle(nombre, email string) string {
	nombre = strings.TrimSpace(nombre)
	if nombre != "" {
		return nombre
	}
	email = strings.TrimSpace(email)
	if i := strings.Index(email, "@"); i > 0 {
		return email[:i]
	}
	return "Dueño"
}

func validarAltaGoogle(carniceriaNombre string) error {
	if strings.TrimSpace(carniceriaNombre) == "" {
		return errors.New("nombre de la carnicería requerido")
	}
	return nil
}
