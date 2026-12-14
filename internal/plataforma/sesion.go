package plataforma

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
)

const cookieSesion = "carniceria_sesion"

type Sesion struct {
	UsuarioID      uuid.UUID `json:"usuarioId"`
	CarniceriaID   uuid.UUID `json:"carniceriaId"`
	SucursalActiva uuid.UUID `json:"sucursalActiva"`
	Rol            string    `json:"rol"`
	Nombre         string    `json:"nombre"`
	Email          string    `json:"email"`
	CSRFToken      string    `json:"csrfToken"`
	Expira         time.Time `json:"expira"`
}

type GestorSesiones struct {
	secreto []byte
	mu      sync.RWMutex
	vivas   map[string]Sesion
}

func NuevoGestorSesiones(secreto string) *GestorSesiones {
	return &GestorSesiones{
		secreto: []byte(secreto),
		vivas:   map[string]Sesion{},
	}
}

func (g *GestorSesiones) Crear(w http.ResponseWriter, s Sesion) (string, error) {
	id := make([]byte, 32)
	if _, err := rand.Read(id); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(id)
	csrf := make([]byte, 24)
	if _, err := rand.Read(csrf); err != nil {
		return "", err
	}
	s.CSRFToken = base64.RawURLEncoding.EncodeToString(csrf)
	s.Expira = time.Now().Add(12 * time.Hour)

	g.mu.Lock()
	g.vivas[token] = s
	g.mu.Unlock()

	http.SetCookie(w, &http.Cookie{
		Name:     cookieSesion,
		Value:    g.firmar(token),
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int((12 * time.Hour).Seconds()),
	})
	return s.CSRFToken, nil
}

func (g *GestorSesiones) Obtener(r *http.Request) (Sesion, bool) {
	c, err := r.Cookie(cookieSesion)
	if err != nil {
		return Sesion{}, false
	}
	token, ok := g.verificar(c.Value)
	if !ok {
		return Sesion{}, false
	}
	g.mu.RLock()
	s, ok := g.vivas[token]
	g.mu.RUnlock()
	if !ok || time.Now().After(s.Expira) {
		return Sesion{}, false
	}
	return s, true
}

func (g *GestorSesiones) Actualizar(r *http.Request, s Sesion) bool {
	c, err := r.Cookie(cookieSesion)
	if err != nil {
		return false
	}
	token, ok := g.verificar(c.Value)
	if !ok {
		return false
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	actual, ok := g.vivas[token]
	if !ok {
		return false
	}
	s.CSRFToken = actual.CSRFToken
	s.Expira = actual.Expira
	g.vivas[token] = s
	return true
}

func (g *GestorSesiones) Borrar(w http.ResponseWriter, r *http.Request) {
	c, err := r.Cookie(cookieSesion)
	if err == nil {
		if token, ok := g.verificar(c.Value); ok {
			g.mu.Lock()
			delete(g.vivas, token)
			g.mu.Unlock()
		}
	}
	http.SetCookie(w, &http.Cookie{
		Name:     cookieSesion,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		MaxAge:   -1,
	})
}

func (g *GestorSesiones) firmar(token string) string {
	mac := hmac.New(sha256.New, g.secreto)
	mac.Write([]byte(token))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return token + "." + sig
}

func (g *GestorSesiones) verificar(valor string) (string, bool) {
	partes := strings.Split(valor, ".")
	if len(partes) != 2 {
		return "", false
	}
	mac := hmac.New(sha256.New, g.secreto)
	mac.Write([]byte(partes[0]))
	esperada := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(esperada), []byte(partes[1])) {
		return "", false
	}
	return partes[0], true
}

func ValidarCSRF(r *http.Request, s Sesion) bool {
	token := r.Header.Get("X-CSRF-Token")
	if token == "" {
		token = r.FormValue("csrfToken")
	}
	return token != "" && hmac.Equal([]byte(token), []byte(s.CSRFToken))
}

func JSON(w http.ResponseWriter, codigo int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(codigo)
	_ = json.NewEncoder(w).Encode(v)
}

func ErrorJSON(w http.ResponseWriter, codigo int, mensaje string) {
	JSON(w, codigo, map[string]string{"error": mensaje})
}
