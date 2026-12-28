package auth

import (
	"context"
	"errors"
	"strings"

	firebase "firebase.google.com/go/v4"
	"firebase.google.com/go/v4/auth"
)

type IdentidadGoogle struct {
	UID    string
	Email  string
	Nombre string
}

type VerificadorGoogle struct {
	cliente *auth.Client
}

func NuevoVerificadorGoogle(ctx context.Context, proyecto string) (*VerificadorGoogle, error) {
	app, err := firebase.NewApp(ctx, &firebase.Config{ProjectID: proyecto})
	if err != nil {
		return nil, err
	}
	cliente, err := app.Auth(ctx)
	if err != nil {
		return nil, err
	}
	return &VerificadorGoogle{cliente: cliente}, nil
}

func (v *VerificadorGoogle) Verificar(ctx context.Context, idToken string) (IdentidadGoogle, error) {
	if v == nil || v.cliente == nil {
		return IdentidadGoogle{}, errors.New("google no está disponible")
	}
	idToken = strings.TrimSpace(idToken)
	if idToken == "" {
		return IdentidadGoogle{}, errors.New("falta el acceso de Google")
	}
	token, err := v.cliente.VerifyIDToken(ctx, idToken)
	if err != nil {
		return IdentidadGoogle{}, errors.New("no se pudo validar el acceso de Google")
	}
	email, _ := token.Claims["email"].(string)
	email = strings.ToLower(strings.TrimSpace(email))
	if email == "" {
		return IdentidadGoogle{}, errors.New("Google no entregó un correo")
	}
	verificado, _ := token.Claims["email_verified"].(bool)
	if !verificado {
		return IdentidadGoogle{}, errors.New("el correo de Google no está verificado")
	}
	nombre, _ := token.Claims["name"].(string)
	return IdentidadGoogle{UID: token.UID, Email: email, Nombre: strings.TrimSpace(nombre)}, nil
}
