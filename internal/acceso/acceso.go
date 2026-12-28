package acceso

import (
	"context"
	"net/http"

	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
)

const (
	Sucursales  = "sucursales"
	Nomina      = "nomina"
	Proveedores = "proveedores"
	Ventas      = "ventas"
	Inventario  = "inventario"
	Preparacion = "preparacion"
	Clientes    = "clientes"
	Resultado   = "resultado"
	Auditoria   = "auditoria"
)

var Catalogo = []string{
	Sucursales, Nomina, Proveedores, Ventas, Inventario, Preparacion, Clientes, Resultado, Auditoria,
}

var operativas = map[string]struct{}{
	Ventas: {}, Inventario: {}, Preparacion: {}, Clientes: {}, Resultado: {},
}

func Valida(seccion string) bool {
	for _, s := range Catalogo {
		if s == seccion {
			return true
		}
	}
	return false
}

func Permitido(ctx context.Context, db *tienda.Cliente, s plataforma.Sesion, seccion string, modificar bool) bool {
	if s.Rol == "dueno" {
		return true
	}
	personas, err := db.Donde(ctx, "personal", "usuarioId", s.UsuarioID.String())
	if err != nil {
		return false
	}
	var rolID string
	ligada := false
	for _, doc := range personas {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			continue
		}
		ligada = true
		rolID = tienda.Cadena(m, "rolId")
		break
	}
	if ligada && rolID != "" {
		secciones, err := db.Donde(ctx, "rolSecciones", "rolId", rolID)
		if err != nil {
			return false
		}
		for _, doc := range secciones {
			m := tienda.Datos(doc)
			if tienda.Cadena(m, "seccion") != seccion {
				continue
			}
			if modificar && !tienda.Bool(m, "puedeModificar") {
				return false
			}
			return true
		}
		return false
	}
	if ligada {
		return false
	}
	_, es := operativas[seccion]
	return es
}

func Entrar(db *tienda.Cliente, seccion string) func(http.Handler) http.Handler {
	return exige(db, seccion, false)
}

func Modificar(db *tienda.Cliente, seccion string) func(http.Handler) http.Handler {
	return exige(db, seccion, true)
}

func EntrarAlguno(db *tienda.Cliente, secciones ...string) func(http.Handler) http.Handler {
	return func(siguiente http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			s, ok := plataforma.SesionDe(r.Context())
			if !ok {
				plataforma.ErrorJSON(w, http.StatusUnauthorized, "debe iniciar sesión")
				return
			}
			for _, sec := range secciones {
				if Permitido(r.Context(), db, s, sec, false) {
					siguiente.ServeHTTP(w, r)
					return
				}
			}
			plataforma.ErrorJSON(w, http.StatusForbidden, "no tiene permiso")
		})
	}
}

func exige(db *tienda.Cliente, seccion string, modificar bool) func(http.Handler) http.Handler {
	return func(siguiente http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			s, ok := plataforma.SesionDe(r.Context())
			if !ok {
				plataforma.ErrorJSON(w, http.StatusUnauthorized, "debe iniciar sesión")
				return
			}
			if !Permitido(r.Context(), db, s, seccion, modificar) {
				plataforma.ErrorJSON(w, http.StatusForbidden, "no tiene permiso")
				return
			}
			siguiente.ServeHTTP(w, r)
		})
	}
}
