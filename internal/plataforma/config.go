package plataforma

import (
	"os"
	"strings"
)

type Config struct {
	DatabaseURL       string
	SessionSecret     string
	HTTPAddr          string
	StaticDir         string
	ImpresionConfigDir string
}

func CargarConfig() Config {
	return Config{
		DatabaseURL:        env("DATABASE_URL", "postgres://carniceria:carniceria@localhost:5432/carniceria?sslmode=disable"),
		SessionSecret:      env("SESSION_SECRET", "dev-secret-cambia-en-produccion"),
		HTTPAddr:           env("HTTP_ADDR", ":8080"),
		StaticDir:          env("STATIC_DIR", "frontend/dist/frontend/browser"),
		ImpresionConfigDir: env("IMPRESION_CONFIG_DIR", "data/impresion"),
	}
}

func env(clave, def string) string {
	if v := strings.TrimSpace(os.Getenv(clave)); v != "" {
		return v
	}
	return def
}
