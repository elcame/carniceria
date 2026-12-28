package auth

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/plataforma"
)

type Handler struct {
	svc        *Servicio
	sesiones   *plataforma.GestorSesiones
	google     *VerificadorGoogle
}

func NuevoHandler(svc *Servicio, sesiones *plataforma.GestorSesiones, google *VerificadorGoogle) *Handler {
	return &Handler{svc: svc, sesiones: sesiones, google: google}
}

func (h *Handler) MontarPublicas(r chi.Router) {
	r.Post("/api/auth/registro", h.registro)
	r.Post("/api/auth/login", h.login)
	r.Post("/api/auth/google", h.googleLogin)
	r.Post("/api/auth/google/registro", h.googleRegistro)
}

func (h *Handler) MontarPrivadas(r chi.Router) {
	r.Post("/api/auth/logout", h.logout)
	r.Get("/api/auth/yo", h.yo)
	r.With(plataforma.RequiereRol("dueno")).Get("/api/cajeros", h.listarCajeros)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/cajeros", h.crearCajero)
	r.With(plataforma.RequiereRol("dueno")).Patch("/api/cajeros/{id}/activo", h.setActivo)
}

func (h *Handler) registro(w http.ResponseWriter, r *http.Request) {
	var req RegistroRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	u, sucursal, err := h.svc.Registrar(r.Context(), req)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	csrf, err := h.sesiones.Crear(w, plataforma.Sesion{
		UsuarioID:      u.ID,
		CarniceriaID:   u.CarniceriaID,
		SucursalActiva: sucursal,
		Rol:            u.Rol,
		Nombre:         u.Nombre,
		Email:          u.Email,
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "no se pudo crear la sesión")
		return
	}
	plataforma.JSON(w, http.StatusCreated, SesionVista{
		UsuarioID: u.ID, CarniceriaID: u.CarniceriaID, SucursalActiva: sucursal,
		Rol: u.Rol, Nombre: u.Nombre, Email: u.Email, CSRFToken: csrf,
	})
}

func (h *Handler) login(w http.ResponseWriter, r *http.Request) {
	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	u, sucursal, err := h.svc.Login(r.Context(), req)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusUnauthorized, err.Error())
		return
	}
	csrf, err := h.sesiones.Crear(w, plataforma.Sesion{
		UsuarioID:      u.ID,
		CarniceriaID:   u.CarniceriaID,
		SucursalActiva: sucursal,
		Rol:            u.Rol,
		Nombre:         u.Nombre,
		Email:          u.Email,
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "no se pudo crear la sesión")
		return
	}
	plataforma.JSON(w, http.StatusOK, SesionVista{
		UsuarioID: u.ID, CarniceriaID: u.CarniceriaID, SucursalActiva: sucursal,
		Rol: u.Rol, Nombre: u.Nombre, Email: u.Email, CSRFToken: csrf,
	})
}

func (h *Handler) googleLogin(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IDToken string `json:"idToken"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	identidad, err := h.google.Verificar(r.Context(), req.IDToken)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusUnauthorized, err.Error())
		return
	}
	u, sucursal, decision, err := h.svc.EntrarGoogle(r.Context(), identidad.Email)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusUnauthorized, err.Error())
		return
	}
	if decision == googleAlta {
		plataforma.JSON(w, http.StatusOK, map[string]any{
			"necesitaNegocio": true,
			"email":           identidad.Email,
			"nombre":          nombreGoogle(identidad.Nombre, identidad.Email),
		})
		return
	}
	h.responderSesion(w, u, sucursal, http.StatusOK)
}

func (h *Handler) googleRegistro(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IDToken          string `json:"idToken"`
		CarniceriaNombre string `json:"carniceriaNombre"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	identidad, err := h.google.Verificar(r.Context(), req.IDToken)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusUnauthorized, err.Error())
		return
	}
	u, sucursal, err := h.svc.RegistrarGoogle(r.Context(), identidad.Email, identidad.Nombre, req.CarniceriaNombre)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	h.responderSesion(w, u, sucursal, http.StatusCreated)
}

func (h *Handler) responderSesion(w http.ResponseWriter, u usuarioFila, sucursal uuid.UUID, codigo int) {
	csrf, err := h.sesiones.Crear(w, plataforma.Sesion{
		UsuarioID:      u.ID,
		CarniceriaID:   u.CarniceriaID,
		SucursalActiva: sucursal,
		Rol:            u.Rol,
		Nombre:         u.Nombre,
		Email:          u.Email,
	})
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "no se pudo crear la sesión")
		return
	}
	plataforma.JSON(w, codigo, SesionVista{
		UsuarioID: u.ID, CarniceriaID: u.CarniceriaID, SucursalActiva: sucursal,
		Rol: u.Rol, Nombre: u.Nombre, Email: u.Email, CSRFToken: csrf,
	})
}

func (h *Handler) logout(w http.ResponseWriter, r *http.Request) {
	h.sesiones.Borrar(w, r)
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "true"})
}

func (h *Handler) yo(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	plataforma.JSON(w, http.StatusOK, SesionVista{
		UsuarioID: s.UsuarioID, CarniceriaID: s.CarniceriaID, SucursalActiva: s.SucursalActiva,
		Rol: s.Rol, Nombre: s.Nombre, Email: s.Email, CSRFToken: s.CSRFToken,
	})
}

func (h *Handler) crearCajero(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var req CrearCajeroRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	u, err := h.svc.CrearCajero(r.Context(), s, req)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, u)
}

func (h *Handler) listarCajeros(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	lista, err := h.svc.ListarCajeros(r.Context(), s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, lista)
}

func (h *Handler) setActivo(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Activo bool `json:"activo"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if err := h.svc.SetActivo(r.Context(), s, id, body.Activo); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]bool{"activo": body.Activo})
}
