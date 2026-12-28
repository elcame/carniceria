package impresion

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"text/template"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/recibos"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

type ConfigLocal struct {
	PorSucursal map[string]string `json:"porSucursal"`
}

type Handler struct {
	db        *tienda.Cliente
	configDir string
	recibos   *recibos.Handler
}

func NuevoHandler(db *tienda.Cliente, configDir string) *Handler {
	_ = os.MkdirAll(configDir, 0o755)
	return &Handler{db: db, configDir: configDir}
}

func (h *Handler) Montar(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Ventas)
	r.With(ver).Get("/api/impresion/impresoras", h.listar)
	r.With(ver).Get("/api/impresion/preferida", h.preferida)
	r.With(ver).Put("/api/impresion/preferida", h.guardarPreferida)
	r.With(ver).Post("/api/impresion/imprimir/{ventaId}", h.imprimir)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	nombres, err := listarImpresoras()
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]any{"impresoras": nombres})
}

func (h *Handler) preferida(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	cfg := h.leerConfig()
	nombre := cfg.PorSucursal[s.SucursalActiva.String()]
	var formato string
	m, _ := h.db.Leer(r.Context(), "sucursales", s.SucursalActiva.String())
	formato = tienda.Cadena(m, "formatoImpresion")
	plataforma.JSON(w, http.StatusOK, map[string]string{
		"impresora": nombre,
		"formato":   formato,
	})
}

func (h *Handler) guardarPreferida(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Impresora string `json:"impresora"`
		Formato   string `json:"formato"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	cfg := h.leerConfig()
	if cfg.PorSucursal == nil {
		cfg.PorSucursal = map[string]string{}
	}
	cfg.PorSucursal[s.SucursalActiva.String()] = body.Impresora
	if err := h.guardarConfig(cfg); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if body.Formato != "" {
		if body.Formato != "ticket80" && body.Formato != "ticket58" && body.Formato != "carta" {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "formato inválido")
			return
		}
		m, err := h.db.Leer(r.Context(), "sucursales", s.SucursalActiva.String())
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if m != nil && tienda.Cadena(m, "carniceriaId") == s.CarniceriaID.String() {
			if _, err := h.db.Ref("sucursales", s.SucursalActiva.String()).Update(r.Context(), []firestore.Update{
				{Path: "formatoImpresion", Value: body.Formato},
			}); err != nil {
				plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
				return
			}
		}
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "true"})
}

func (h *Handler) imprimir(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	ventaID, err := uuid.Parse(chi.URLParam(r, "ventaId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}

	recibo, err := h.cargarRecibo(r, s.CarniceriaID, ventaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "recibo no encontrado")
		return
	}

	cfg := h.leerConfig()
	impresora := cfg.PorSucursal[s.SucursalActiva.String()]
	texto := renderTicket(recibo)
	if err := imprimirTexto(impresora, texto); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "true"})
}

type reciboData struct {
	Consecutivo int64
	Estado      string
	Negocio     string
	NIT         string
	Telefono    string
	Direccion   string
	Sucursal    string
	Cajero      string
	Fecha       string
	Total       decimal.Decimal
	Formato     string
	Items       []struct {
		Nombre   string
		Cantidad decimal.Decimal
		Precio   decimal.Decimal
		Subtotal decimal.Decimal
	}
}

func textoInstante(m map[string]any, k string) string {
	t := tienda.Fecha(m, k)
	if t.IsZero() {
		return tienda.Cadena(m, k)
	}
	return tienda.RFC3339(t.In(time.Local))
}

func (h *Handler) cargarRecibo(r *http.Request, carniceriaID, ventaID uuid.UUID) (reciboData, error) {
	var rec reciboData
	venta, err := h.db.Leer(r.Context(), "ventas", ventaID.String())
	if err != nil {
		return rec, err
	}
	if venta == nil || tienda.Cadena(venta, "carniceriaId") != carniceriaID.String() {
		return rec, fmt.Errorf("recibo no encontrado")
	}
	carniceria, err := h.db.Leer(r.Context(), "carnicerias", tienda.Cadena(venta, "carniceriaId"))
	if err != nil {
		return rec, err
	}
	sucursal, err := h.db.Leer(r.Context(), "sucursales", tienda.Cadena(venta, "sucursalId"))
	if err != nil {
		return rec, err
	}
	usuario, err := h.db.Leer(r.Context(), "usuarios", tienda.Cadena(venta, "usuarioId"))
	if err != nil {
		return rec, err
	}
	if carniceria == nil || sucursal == nil || usuario == nil {
		return rec, fmt.Errorf("recibo no encontrado")
	}
	rec.Consecutivo = tienda.Entero64(venta, "consecutivo")
	rec.Estado = tienda.Cadena(venta, "estado")
	rec.Total = tienda.Dinero(venta, "total")
	rec.Fecha = textoInstante(venta, "creadaEn")
	rec.Negocio = tienda.Cadena(carniceria, "nombre")
	rec.NIT = tienda.Cadena(carniceria, "nit")
	rec.Telefono = tienda.Cadena(carniceria, "telefono")
	rec.Direccion = tienda.Cadena(carniceria, "direccion")
	rec.Sucursal = tienda.Cadena(sucursal, "nombre")
	rec.Formato = tienda.Cadena(sucursal, "formatoImpresion")
	rec.Cajero = tienda.Cadena(usuario, "nombre")

	for _, item := range tienda.Mapas(venta["items"]) {
		pid := tienda.UUID(item, "productoId")
		if pid == uuid.Nil {
			continue
		}
		prod, err := h.db.Leer(r.Context(), "productos", pid.String())
		if err != nil {
			return rec, err
		}
		if prod == nil {
			continue
		}
		rec.Items = append(rec.Items, struct {
			Nombre   string
			Cantidad decimal.Decimal
			Precio   decimal.Decimal
			Subtotal decimal.Decimal
		}{
			Nombre:   tienda.Cadena(prod, "nombre"),
			Cantidad: tienda.Dinero(item, "cantidad"),
			Precio:   tienda.Dinero(item, "precioUnitario"),
			Subtotal: tienda.Dinero(item, "subtotal"),
		})
	}
	return rec, nil
}

func (h *Handler) leerConfig() ConfigLocal {
	ruta := filepath.Join(h.configDir, "impresoras.json")
	b, err := os.ReadFile(ruta)
	if err != nil {
		return ConfigLocal{PorSucursal: map[string]string{}}
	}
	var cfg ConfigLocal
	if err := json.Unmarshal(b, &cfg); err != nil {
		return ConfigLocal{PorSucursal: map[string]string{}}
	}
	if cfg.PorSucursal == nil {
		cfg.PorSucursal = map[string]string{}
	}
	return cfg
}

func (h *Handler) guardarConfig(cfg ConfigLocal) error {
	ruta := filepath.Join(h.configDir, "impresoras.json")
	b, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(ruta, b, 0o644)
}

func listarImpresoras() ([]string, error) {
	if runtime.GOOS != "windows" {
		return []string{"Impresora simulada"}, nil
	}
	cmd := exec.Command("powershell", "-NoProfile", "-Command",
		"Get-Printer | Select-Object -ExpandProperty Name | ConvertTo-Json -Compress")
	out, err := cmd.Output()
	if err != nil {
		return nil, fmt.Errorf("no se pudieron listar impresoras: %w", err)
	}
	texto := strings.TrimSpace(string(out))
	if texto == "" {
		return []string{}, nil
	}
	if strings.HasPrefix(texto, "[") {
		var nombres []string
		if err := json.Unmarshal([]byte(texto), &nombres); err != nil {
			return nil, err
		}
		return nombres, nil
	}
	var una string
	if err := json.Unmarshal([]byte(texto), &una); err != nil {
		return []string{strings.Trim(texto, "\"")}, nil
	}
	return []string{una}, nil
}

func imprimirTexto(impresora, texto string) error {
	tmp, err := os.CreateTemp("", "recibo-*.txt")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.WriteString(texto); err != nil {
		tmp.Close()
		return err
	}
	tmp.Close()

	if runtime.GOOS != "windows" {
		return os.WriteFile("data/ultimo-recibo.txt", []byte(texto), 0o644)
	}

	script := `
param($Printer, $File)
$content = Get-Content -Raw -Path $File
if ([string]::IsNullOrWhiteSpace($Printer)) {
  $content | Out-Printer
} else {
  $content | Out-Printer -Name $Printer
}
`
	cmd := exec.Command("powershell", "-NoProfile", "-Command", script, "-Printer", impresora, "-File", tmp.Name())
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("impresión falló: %v %s", err, stderr.String())
	}
	return nil
}

func renderTicket(r reciboData) string {
	ancho := 42
	if r.Formato == "ticket58" {
		ancho = 32
	}
	if r.Formato == "carta" {
		ancho = 64
	}
	tpl := template.Must(template.New("t").Funcs(template.FuncMap{
		"line": func() string { return strings.Repeat("-", ancho) },
		"money": func(d decimal.Decimal) string {
			return "$" + d.StringFixed(0)
		},
	}).Parse(`{{.Negocio}}
NIT: {{.NIT}}
Tel: {{.Telefono}}
{{.Direccion}}
Sucursal: {{.Sucursal}}
{{line}}
Recibo No. {{.Consecutivo}} {{if eq .Estado "anulada"}}(ANULADA){{end}}
Fecha: {{.Fecha}}
Cajero: {{.Cajero}}
{{line}}
{{range .Items}}{{.Nombre}}
 {{.Cantidad}} x {{money .Precio}} = {{money .Subtotal}}
{{end}}{{line}}
TOTAL: {{money .Total}}
{{line}}
Gracias por su compra
`))
	var buf bytes.Buffer
	_ = tpl.Execute(&buf, r)
	return buf.String()
}
