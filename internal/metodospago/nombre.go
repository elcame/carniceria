package metodospago

import (
	"errors"
	"strings"
)

func validarNombre(nombre string) (string, error) {
	limpio := strings.TrimSpace(nombre)
	if limpio == "" {
		return "", errors.New("nombre del método requerido")
	}
	return limpio, nil
}

func nombresIniciales() []string {
	return []string{"Efectivo", "Nequi", "Transferencia"}
}

func metodoUsable(activo bool) bool {
	return activo
}
