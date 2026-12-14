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

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/recibos"
	"github.com/shopspring/decimal"
)

type ConfigLocal struct {
	PorSucursal map[string]string `json:"porSucursal"`
}

type Handler struct {
	db        *pgxpool.Pool
	configDir string
	recibos   *recibos.Handler
}

func NuevoHandler(db *pgxpool.Pool, configDir string) *Handler {
	_ = os.MkdirAll(configDir, 0o755)
	return &Handler{db: db, configDir: configDir}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/impresion/impresoras", h.listar)
	r.Get("/api/impresion/preferida", h.preferida)
	r.Put("/api/impresion/preferida", h.guardarPreferida)
	r.Post("/api/impresion/imprimir/{ventaId}", h.imprimir)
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
	_ = h.db.QueryRow(r.Context(), `SELECT formato_impresion FROM sucursales WHERE id=$1`, s.SucursalActiva).Scan(&formato)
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
		if _, err := h.db.Exec(r.Context(), `
			UPDATE sucursales SET formato_impresion=$1 WHERE id=$2 AND carniceria_id=$3`,
			body.Formato, s.SucursalActiva, s.CarniceriaID); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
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

func (h *Handler) cargarRecibo(r *http.Request, carniceriaID, ventaID uuid.UUID) (reciboData, error) {
	var rec reciboData
	err := h.db.QueryRow(r.Context(), `
		SELECT v.consecutivo, v.estado, v.total, v.creada_en::text,
		       c.nombre, c.nit, c.telefono, c.direccion,
		       s.nombre, s.formato_impresion, u.nombre
		FROM ventas v
		JOIN carnicerias c ON c.id=v.carniceria_id
		JOIN sucursales s ON s.id=v.sucursal_id
		JOIN usuarios u ON u.id=v.usuario_id
		WHERE v.id=$1 AND v.carniceria_id=$2`, ventaID, carniceriaID,
	).Scan(&rec.Consecutivo, &rec.Estado, &rec.Total, &rec.Fecha,
		&rec.Negocio, &rec.NIT, &rec.Telefono, &rec.Direccion,
		&rec.Sucursal, &rec.Formato, &rec.Cajero)
	if err != nil {
		return rec, err
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT p.nombre, vi.cantidad, vi.precio_unitario, vi.subtotal
		FROM venta_items vi JOIN productos p ON p.id=vi.producto_id
		WHERE vi.venta_id=$1`, ventaID)
	if err != nil {
		return rec, err
	}
	defer rows.Close()
	for rows.Next() {
		var it struct {
			Nombre   string
			Cantidad decimal.Decimal
			Precio   decimal.Decimal
			Subtotal decimal.Decimal
		}
		if err := rows.Scan(&it.Nombre, &it.Cantidad, &it.Precio, &it.Subtotal); err != nil {
			return rec, err
		}
		rec.Items = append(rec.Items, it)
	}
	return rec, rows.Err()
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
