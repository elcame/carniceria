package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/joho/godotenv"
	"github.com/pc/carniceria/internal/auth"
	"github.com/pc/carniceria/internal/clientes"
	"github.com/pc/carniceria/internal/gastos"
	"github.com/pc/carniceria/internal/impresion"
	"github.com/pc/carniceria/internal/inventario"
	"github.com/pc/carniceria/internal/personal"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/preparacion"
	"github.com/pc/carniceria/internal/proveedores"
	"github.com/pc/carniceria/internal/recibos"
	"github.com/pc/carniceria/internal/resultado"
	"github.com/pc/carniceria/internal/sucursales"
	"github.com/pc/carniceria/internal/ventas"
)

func main() {
	_ = godotenv.Load()
	cfg := plataforma.CargarConfig()
	ctx := context.Background()

	pool, err := plataforma.ConectarDB(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("base de datos: %v", err)
	}
	defer pool.Close()

	if err := plataforma.Migrar(ctx, pool, "migrations"); err != nil {
		log.Fatalf("migraciones: %v", err)
	}

	sesiones := plataforma.NuevoGestorSesiones(cfg.SessionSecret)
	authRepo := auth.NuevoRepositorio(pool)
	authSvc := auth.NuevoServicio(authRepo)
	authH := auth.NuevoHandler(authSvc, sesiones)
	sucH := sucursales.NuevoHandler(pool, sesiones)
	invH := inventario.NuevoHandler(pool)
	provH := proveedores.NuevoHandler(pool)
	prepH := preparacion.NuevoHandler(pool)
	venH := ventas.NuevoHandler(pool)
	cliH := clientes.NuevoHandler(pool)
	gasH := gastos.NuevoHandler(pool)
	resH := resultado.NuevoHandler(pool)
	recH := recibos.NuevoHandler(pool)
	impH := impresion.NuevoHandler(pool, cfg.ImpresionConfigDir)
	uploadsPersonal := filepath.Join("data", "uploads", "personal")
	_ = os.MkdirAll(uploadsPersonal, 0o755)
	perH := personal.NuevoHandler(pool, uploadsPersonal)

	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.Timeout(60 * time.Second))
	r.Use(plataforma.CORSDev)

	r.Get("/api/salud", func(w http.ResponseWriter, _ *http.Request) {
		plataforma.JSON(w, http.StatusOK, map[string]string{"estado": "ok"})
	})

	authH.MontarPublicas(r)

	r.Group(func(pr chi.Router) {
		pr.Use(sesiones.RequiereAuth)
		pr.Use(sesiones.RequiereCSRF)
		authH.MontarPrivadas(pr)
		sucH.Montar(pr)
		invH.Montar(pr)
		provH.Montar(pr)
		prepH.Montar(pr)
		venH.Montar(pr)
		cliH.Montar(pr)
		gasH.Montar(pr)
		resH.Montar(pr)
		recH.Montar(pr)
		impH.Montar(pr)
		perH.Montar(pr)
	})

	servirFrontend(r, cfg.StaticDir)

	log.Printf("API escuchando en %s", cfg.HTTPAddr)
	if err := http.ListenAndServe(cfg.HTTPAddr, r); err != nil {
		log.Fatal(err)
	}
}

func servirFrontend(r chi.Router, staticDir string) {
	info, err := os.Stat(staticDir)
	if err != nil || !info.IsDir() {
		log.Printf("frontend no encontrado en %s (solo API)", staticDir)
		return
	}
	fileServer := http.FileServer(http.Dir(staticDir))
	r.Get("/*", func(w http.ResponseWriter, req *http.Request) {
		if strings.HasPrefix(req.URL.Path, "/api/") {
			http.NotFound(w, req)
			return
		}
		ruta := filepath.Join(staticDir, filepath.Clean(req.URL.Path))
		if st, err := os.Stat(ruta); err == nil && !st.IsDir() {
			fileServer.ServeHTTP(w, req)
			return
		}
		http.ServeFile(w, req, filepath.Join(staticDir, "index.html"))
	})
}
