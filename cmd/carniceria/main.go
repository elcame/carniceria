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
	"github.com/pc/carniceria/internal/archivos"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/auth"
	"github.com/pc/carniceria/internal/clientes"
	"github.com/pc/carniceria/internal/compras"
	"github.com/pc/carniceria/internal/gastos"
	"github.com/pc/carniceria/internal/impresion"
	"github.com/pc/carniceria/internal/inventario"
	"github.com/pc/carniceria/internal/metodospago"
	"github.com/pc/carniceria/internal/negocio"
	"github.com/pc/carniceria/internal/personal"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/preparacion"
	"github.com/pc/carniceria/internal/proveedores"
	"github.com/pc/carniceria/internal/recibos"
	"github.com/pc/carniceria/internal/resultado"
	"github.com/pc/carniceria/internal/sucursales"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/pc/carniceria/internal/ventas"
)

func main() {
	_ = godotenv.Load()
	cfg := plataforma.CargarConfig()
	ctx := context.Background()

	db, err := tienda.Abrir(ctx, cfg.FirestoreProject, cfg.FirestoreDatabase)
	if err != nil {
		log.Fatalf("firestore: %v", err)
	}
	defer db.Cerrar()

	sesiones := plataforma.NuevoGestorSesiones(cfg.SessionSecret, db)
	audReg := auditoria.NuevoRegistrador(db)
	audH := auditoria.NuevoHandler(db)
	authRepo := auth.NuevoRepositorio(db, audReg)
	authSvc := auth.NuevoServicio(authRepo)
	googleAuth, err := auth.NuevoVerificadorGoogle(ctx, cfg.FirestoreProject)
	if err != nil {
		log.Fatalf("google: %v", err)
	}
	authH := auth.NuevoHandler(authSvc, sesiones, googleAuth)
	negH := negocio.NuevoHandler(db, audReg)
	sucH := sucursales.NuevoHandler(db, sesiones, audReg)
	invH := inventario.NuevoHandler(db, audReg)
	provH := proveedores.NuevoHandler(db, audReg)
	metH := metodospago.NuevoHandler(db, audReg)
	compH := compras.NuevoHandler(db, audReg, metH)
	prepH := preparacion.NuevoHandler(db, audReg)
	venH := ventas.NuevoHandler(db, audReg)
	cliH := clientes.NuevoHandler(db, audReg)
	gasH := gastos.NuevoHandler(db, audReg)
	resH := resultado.NuevoHandler(db)
	recH := recibos.NuevoHandler(db)
	impH := impresion.NuevoHandler(db, cfg.ImpresionConfigDir)
	almacen, err := archivos.Abrir(ctx, cfg.StorageBucket)
	if err != nil {
		log.Fatalf("storage: %v", err)
	}
	defer almacen.Cerrar()
	perH := personal.NuevoHandler(db, almacen, audReg)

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
		metH.Montar(pr)
		compH.Montar(pr)
		prepH.Montar(pr)
		venH.Montar(pr)
		cliH.Montar(pr)
		gasH.Montar(pr)
		resH.Montar(pr)
		recH.Montar(pr)
		impH.Montar(pr)
		perH.Montar(pr)
		audH.Montar(pr)
		negH.Montar(pr)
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
