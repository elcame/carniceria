package auth

import "github.com/google/uuid"

type RegistroRequest struct {
	Email              string `json:"email"`
	Password           string `json:"password"`
	Nombre             string `json:"nombre"`
	CarniceriaNombre   string `json:"carniceriaNombre"`
	NIT                string `json:"nit"`
	Telefono           string `json:"telefono"`
	Direccion          string `json:"direccion"`
	SucursalNombre     string `json:"sucursalNombre"`
	SucursalDireccion  string `json:"sucursalDireccion"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type CrearCajeroRequest struct {
	Email       string      `json:"email"`
	Password    string      `json:"password"`
	Nombre      string      `json:"nombre"`
	Sucursales  []uuid.UUID `json:"sucursales"`
}

type UsuarioVista struct {
	ID           uuid.UUID   `json:"id"`
	Email        string      `json:"email"`
	Nombre       string      `json:"nombre"`
	Rol          string      `json:"rol"`
	Activo       bool        `json:"activo"`
	Sucursales   []uuid.UUID `json:"sucursales,omitempty"`
}

type SesionVista struct {
	UsuarioID      uuid.UUID `json:"usuarioId"`
	CarniceriaID   uuid.UUID `json:"carniceriaId"`
	SucursalActiva uuid.UUID `json:"sucursalActiva"`
	Rol            string    `json:"rol"`
	Nombre         string    `json:"nombre"`
	Email          string    `json:"email"`
	CSRFToken      string    `json:"csrfToken"`
}
