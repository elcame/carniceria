package negocio

import (
	"errors"
	"strings"
)

type Datos struct {
	Nombre    string `json:"nombre"`
	NIT       string `json:"nit"`
	Telefono  string `json:"telefono"`
	Direccion string `json:"direccion"`
}

func validarDatos(d Datos) (Datos, error) {
	limpio := Datos{
		Nombre:    strings.TrimSpace(d.Nombre),
		NIT:       strings.TrimSpace(d.NIT),
		Telefono:  strings.TrimSpace(d.Telefono),
		Direccion: strings.TrimSpace(d.Direccion),
	}
	if limpio.Nombre == "" {
		return Datos{}, errors.New("nombre del negocio requerido")
	}
	return limpio, nil
}
