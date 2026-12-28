package plataforma

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCrearUsaCookieSessionParaHosting(t *testing.T) {
	g := NuevoGestorSesiones("secreto-prueba", nil)
	rec := httptest.NewRecorder()
	if _, err := g.Crear(rec, Sesion{}); err != nil {
		t.Fatal(err)
	}
	cookies := rec.Result().Cookies()
	if len(cookies) != 1 || cookies[0].Name != "__session" {
		t.Fatalf("Hosting solo reenvía la cookie __session, obtuve %#v", cookies)
	}
}

func TestObtenerAceptaCookieSession(t *testing.T) {
	g := NuevoGestorSesiones("secreto-prueba", nil)
	crear := httptest.NewRecorder()
	if _, err := g.Crear(crear, Sesion{Nombre: "Jose"}); err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodGet, "/api/sucursales", nil)
	req.AddCookie(crear.Result().Cookies()[0])
	s, ok := g.Obtener(req)
	if !ok || s.Nombre != "Jose" {
		t.Fatal("la cookie __session debía recuperar la sesión")
	}
}
