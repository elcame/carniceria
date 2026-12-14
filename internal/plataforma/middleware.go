package plataforma

import (
	"context"
	"net/http"
)

type ctxKey int

const claveSesion ctxKey = 1

func SesionDe(ctx context.Context) (Sesion, bool) {
	s, ok := ctx.Value(claveSesion).(Sesion)
	return s, ok
}

func (g *GestorSesiones) RequiereAuth(siguiente http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		s, ok := g.Obtener(r)
		if !ok {
			ErrorJSON(w, http.StatusUnauthorized, "debe iniciar sesión")
			return
		}
		ctx := context.WithValue(r.Context(), claveSesion, s)
		siguiente.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (g *GestorSesiones) RequiereCSRF(siguiente http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions {
			siguiente.ServeHTTP(w, r)
			return
		}
		s, ok := SesionDe(r.Context())
		if !ok {
			ErrorJSON(w, http.StatusUnauthorized, "debe iniciar sesión")
			return
		}
		if !ValidarCSRF(r, s) {
			ErrorJSON(w, http.StatusForbidden, "token CSRF inválido")
			return
		}
		siguiente.ServeHTTP(w, r)
	})
}

func RequiereRol(roles ...string) func(http.Handler) http.Handler {
	permitidos := map[string]struct{}{}
	for _, r := range roles {
		permitidos[r] = struct{}{}
	}
	return func(siguiente http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			s, ok := SesionDe(r.Context())
			if !ok {
				ErrorJSON(w, http.StatusUnauthorized, "debe iniciar sesión")
				return
			}
			if _, ok := permitidos[s.Rol]; !ok {
				ErrorJSON(w, http.StatusForbidden, "no tiene permiso")
				return
			}
			siguiente.ServeHTTP(w, r)
		})
	}
}

func CORSDev(siguiente http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origen := r.Header.Get("Origin")
		if origen == "http://localhost:4200" {
			w.Header().Set("Access-Control-Allow-Origin", origen)
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		siguiente.ServeHTTP(w, r)
	})
}
