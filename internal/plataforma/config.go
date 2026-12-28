package plataforma

import (
	"os"
	"strings"
)

type Config struct {
	FirestoreProject   string
	FirestoreDatabase  string
	SessionSecret      string
	HTTPAddr           string
	StaticDir          string
	ImpresionConfigDir string
	StorageBucket      string
}

func CargarConfig() Config {
	return Config{
		FirestoreProject:   env("FIRESTORE_PROJECT", "dianeto-carniceria"),
		FirestoreDatabase:  env("FIRESTORE_DATABASE", "dianeto"),
		SessionSecret:      env("SESSION_SECRET", "dev-secret-cambia-en-produccion"),
		HTTPAddr:           direccionHTTP(),
		StaticDir:          env("STATIC_DIR", "frontend/dist/frontend/browser"),
		ImpresionConfigDir: env("IMPRESION_CONFIG_DIR", "data/impresion"),
		StorageBucket:      env("STORAGE_BUCKET", "dianeto-carniceria.firebasestorage.app"),
	}
}

func direccionHTTP() string {
	if p := strings.TrimSpace(os.Getenv("PORT")); p != "" {
		if strings.HasPrefix(p, ":") {
			return p
		}
		return ":" + p
	}
	return env("HTTP_ADDR", ":8080")
}

func env(clave, def string) string {
	if v := strings.TrimSpace(os.Getenv(clave)); v != "" {
		return v
	}
	return def
}
