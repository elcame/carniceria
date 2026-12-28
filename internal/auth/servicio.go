package auth

import (
	"context"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/plataforma"
	"golang.org/x/crypto/bcrypt"
)

type Servicio struct {
	repo *Repositorio
}

func NuevoServicio(repo *Repositorio) *Servicio {
	return &Servicio{repo: repo}
}

func (s *Servicio) Registrar(ctx context.Context, req RegistroRequest) (usuarioFila, uuid.UUID, error) {
	if err := validarRegistro(req); err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	return s.repo.Registrar(ctx, req, string(hash))
}

func (s *Servicio) Login(ctx context.Context, req LoginRequest) (usuarioFila, uuid.UUID, error) {
	if strings.TrimSpace(req.Email) == "" || req.Password == "" {
		return usuarioFila{}, uuid.Nil, errors.New("email y contraseña requeridos")
	}
	u, err := s.repo.BuscarPorEmail(ctx, req.Email)
	if err != nil {
		return usuarioFila{}, uuid.Nil, errors.New("credenciales inválidas")
	}
	if u.PasswordHash == "" {
		return usuarioFila{}, uuid.Nil, errors.New("credenciales inválidas")
	}
	if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(req.Password)); err != nil {
		return usuarioFila{}, uuid.Nil, errors.New("credenciales inválidas")
	}
	var sucursal uuid.UUID
	if u.Rol == "dueno" {
		sucursal, err = s.repo.PrimeraSucursalDueno(ctx, u.CarniceriaID)
	} else {
		sucursal, err = s.repo.PrimeraSucursalCajero(ctx, u.ID)
	}
	if err != nil {
		return usuarioFila{}, uuid.Nil, errors.New("usuario sin sucursal asignada")
	}
	return u, sucursal, nil
}

func (s *Servicio) EntrarGoogle(ctx context.Context, email string) (usuarioFila, uuid.UUID, string, error) {
	cuenta, err := s.repo.BuscarCuentaPorEmail(ctx, email)
	if err != nil {
		return usuarioFila{}, uuid.Nil, "", err
	}
	decision, err := decidirGoogle(cuenta)
	if err != nil {
		return usuarioFila{}, uuid.Nil, "", err
	}
	if decision == googleAlta {
		return usuarioFila{}, uuid.Nil, decision, nil
	}
	sucursal, err := s.repo.PrimeraSucursalDueno(ctx, cuenta.CarniceriaID)
	if err != nil {
		return usuarioFila{}, uuid.Nil, "", errors.New("usuario sin sucursal asignada")
	}
	return *cuenta, sucursal, decision, nil
}

func (s *Servicio) RegistrarGoogle(ctx context.Context, email, nombre, carniceriaNombre string) (usuarioFila, uuid.UUID, error) {
	if err := validarAltaGoogle(carniceriaNombre); err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	cuenta, err := s.repo.BuscarCuentaPorEmail(ctx, email)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	if cuenta != nil {
		return usuarioFila{}, uuid.Nil, errors.New("ese correo ya tiene cuenta")
	}
	return s.repo.Registrar(ctx, RegistroRequest{
		Email:            email,
		Nombre:           nombreGoogle(nombre, email),
		CarniceriaNombre: carniceriaNombre,
		SucursalNombre:   "Principal",
	}, "")
}

func (s *Servicio) CrearCajero(ctx context.Context, ses plataforma.Sesion, req CrearCajeroRequest) (UsuarioVista, error) {
	if strings.TrimSpace(req.Email) == "" || strings.TrimSpace(req.Nombre) == "" || len(req.Password) < 6 {
		return UsuarioVista{}, errors.New("datos de cajero incompletos")
	}
	if len(req.Sucursales) == 0 {
		return UsuarioVista{}, errors.New("asigne al menos una sucursal")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return UsuarioVista{}, err
	}
	return s.repo.CrearCajero(ctx, ses, req, string(hash))
}

func (s *Servicio) ListarCajeros(ctx context.Context, carniceriaID uuid.UUID) ([]UsuarioVista, error) {
	return s.repo.ListarCajeros(ctx, carniceriaID)
}

func (s *Servicio) SetActivo(ctx context.Context, ses plataforma.Sesion, usuarioID uuid.UUID, activo bool) error {
	return s.repo.SetActivo(ctx, ses, usuarioID, activo)
}

func validarRegistro(req RegistroRequest) error {
	if strings.TrimSpace(req.Email) == "" || strings.TrimSpace(req.Nombre) == "" {
		return errors.New("nombre y email requeridos")
	}
	if len(req.Password) < 6 {
		return errors.New("la contraseña debe tener al menos 6 caracteres")
	}
	if strings.TrimSpace(req.CarniceriaNombre) == "" {
		return errors.New("nombre de la carnicería requerido")
	}
	return nil
}
