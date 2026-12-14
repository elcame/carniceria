package personal

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/shopspring/decimal"
	"github.com/pc/carniceria/internal/plataforma"
)

type Pago struct {
	ID              uuid.UUID       `json:"id"`
	PersonalID      uuid.UUID       `json:"personalId"`
	FechaPago       string          `json:"fechaPago"`
	Monto           decimal.Decimal `json:"monto"`
	PeriodoEtiqueta string          `json:"periodoEtiqueta"`
	Nota            string          `json:"nota"`
	DocumentoNombre string          `json:"documentoNombre,omitempty"`
	DocumentoTipo   string          `json:"documentoTipo,omitempty"`
	TieneDocumento  bool            `json:"tieneDocumento"`
}

func (h *Handler) montarPagos(r chi.Router) {
	// Rutas fijas antes de {id} para no capturar "pagos" como UUID.
	r.With(plataforma.RequiereRol("dueno")).Post("/api/personal/pagos/{pagoId}/documento", h.subirDocumentoPago)
	r.With(plataforma.RequiereRol("dueno")).Get("/api/personal/pagos/{pagoId}/documento", h.descargarDocumentoPago)
	r.With(plataforma.RequiereRol("dueno")).Get("/api/personal/{id}/pagos", h.listarPagos)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/personal/{id}/pagos", h.crearPago)
}

func (h *Handler) listarPagos(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	personalID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	if err := h.validarPersonal(r, s.CarniceriaID, personalID); err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "persona no encontrada")
		return
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT id, personal_id, fecha_pago::text, monto, periodo_etiqueta, nota,
			documento_nombre, documento_tipo, (documento_ruta <> '')
		FROM personal_pagos
		WHERE carniceria_id=$1 AND personal_id=$2
		ORDER BY fecha_pago DESC, creado_en DESC`, s.CarniceriaID, personalID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	out := make([]Pago, 0)
	for rows.Next() {
		p, err := escanearPago(rows)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, p)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearPago(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	personalID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	if err := h.validarPersonal(r, s.CarniceriaID, personalID); err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "persona no encontrada")
		return
	}
	var body struct {
		FechaPago string `json:"fechaPago"`
		Monto     string `json:"monto"`
		Nota      string `json:"nota"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	fecha := strings.TrimSpace(body.FechaPago)
	if len(fecha) < 10 {
		fecha = time.Now().Format("2006-01-02")
	} else {
		fecha = fecha[:10]
	}
	monto, err := decimal.NewFromString(strings.TrimSpace(body.Monto))
	if err != nil || monto.IsNegative() {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "monto inválido")
		return
	}
	var dia int
	var frecuencia string
	_ = h.db.QueryRow(r.Context(), `
		SELECT dia_pago, frecuencia_pago FROM personal WHERE id=$1 AND carniceria_id=$2`,
		personalID, s.CarniceriaID).Scan(&dia, &frecuencia)
	fParse, _ := time.ParseInLocation("2006-01-02", fecha, time.Local)
	etiqueta := etiquetaPeriodo(fParse, frecuencia, dia)

	var id uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		INSERT INTO personal_pagos(carniceria_id, personal_id, fecha_pago, monto, periodo_etiqueta, nota)
		VALUES($1,$2,$3::date,$4,$5,$6)
		RETURNING id`,
		s.CarniceriaID, personalID, fecha, monto, etiqueta, strings.TrimSpace(body.Nota),
	).Scan(&id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	p, err := h.obtenerPago(r, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, p)
}

func (h *Handler) subirDocumentoPago(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	pagoID, err := uuid.Parse(chi.URLParam(r, "pagoId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var existe bool
	_ = h.db.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM personal_pagos WHERE id=$1 AND carniceria_id=$2)`,
		pagoID, s.CarniceriaID).Scan(&existe)
	if !existe {
		plataforma.ErrorJSON(w, http.StatusNotFound, "pago no encontrado")
		return
	}
	if err := r.ParseMultipartForm(8 << 20); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "archivo inválido o demasiado grande")
		return
	}
	file, header, err := r.FormFile("archivo")
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "debe enviar un archivo")
		return
	}
	defer file.Close()
	tipo, ext, err := validarArchivo(header.Filename, header.Header.Get("Content-Type"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := os.MkdirAll(h.uploadsDir, 0o755); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "no se pudo preparar almacenamiento")
		return
	}
	nombreArchivo := fmt.Sprintf("pago_%s_%d%s", pagoID.String(), time.Now().Unix(), ext)
	ruta := filepath.Join(h.uploadsDir, nombreArchivo)
	destino, err := os.Create(ruta)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "no se pudo guardar el archivo")
		return
	}
	defer destino.Close()
	if _, err := io.Copy(destino, file); err != nil {
		_ = os.Remove(ruta)
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "error al guardar archivo")
		return
	}
	var rutaVieja string
	_ = h.db.QueryRow(r.Context(), `
		SELECT documento_ruta FROM personal_pagos WHERE id=$1 AND carniceria_id=$2`,
		pagoID, s.CarniceriaID).Scan(&rutaVieja)
	_, err = h.db.Exec(r.Context(), `
		UPDATE personal_pagos
		SET documento_ruta=$1, documento_nombre=$2, documento_tipo=$3
		WHERE id=$4 AND carniceria_id=$5`,
		ruta, header.Filename, tipo, pagoID, s.CarniceriaID,
	)
	if err != nil {
		_ = os.Remove(ruta)
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if rutaVieja != "" && rutaVieja != ruta {
		_ = os.Remove(rutaVieja)
	}
	p, err := h.obtenerPago(r, s.CarniceriaID, pagoID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, p)
}

func (h *Handler) descargarDocumentoPago(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	pagoID, err := uuid.Parse(chi.URLParam(r, "pagoId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var ruta, nombre, tipo string
	err = h.db.QueryRow(r.Context(), `
		SELECT documento_ruta, documento_nombre, documento_tipo
		FROM personal_pagos WHERE id=$1 AND carniceria_id=$2`, pagoID, s.CarniceriaID,
	).Scan(&ruta, &nombre, &tipo)
	if errors.Is(err, pgx.ErrNoRows) || ruta == "" {
		plataforma.ErrorJSON(w, http.StatusNotFound, "documento no encontrado")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if tipo == "pdf" {
		w.Header().Set("Content-Type", "application/pdf")
	} else if tipo == "image" {
		w.Header().Set("Content-Type", "image/jpeg")
	} else {
		w.Header().Set("Content-Type", "application/octet-stream")
	}
	w.Header().Set("Content-Disposition", fmt.Sprintf(`inline; filename="%s"`, nombre))
	http.ServeFile(w, r, ruta)
}

func (h *Handler) validarPersonal(r *http.Request, carniceriaID, personalID uuid.UUID) error {
	var ok bool
	_ = h.db.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM personal WHERE id=$1 AND carniceria_id=$2)`,
		personalID, carniceriaID).Scan(&ok)
	if !ok {
		return errors.New("persona no encontrada")
	}
	return nil
}

func (h *Handler) ultimoPagoFecha(r *http.Request, carniceriaID, personalID uuid.UUID) *time.Time {
	var fecha *time.Time
	_ = h.db.QueryRow(r.Context(), `
		SELECT fecha_pago FROM personal_pagos
		WHERE carniceria_id=$1 AND personal_id=$2
		ORDER BY fecha_pago DESC LIMIT 1`, carniceriaID, personalID).Scan(&fecha)
	return fecha
}

func (h *Handler) obtenerPago(r *http.Request, carniceriaID, id uuid.UUID) (Pago, error) {
	row := h.db.QueryRow(r.Context(), `
		SELECT id, personal_id, fecha_pago::text, monto, periodo_etiqueta, nota,
			documento_nombre, documento_tipo, (documento_ruta <> '')
		FROM personal_pagos WHERE id=$1 AND carniceria_id=$2`, id, carniceriaID)
	return escanearPago(row)
}

func escanearPago(row escanner) (Pago, error) {
	var p Pago
	var fecha string
	err := row.Scan(
		&p.ID, &p.PersonalID, &fecha, &p.Monto, &p.PeriodoEtiqueta, &p.Nota,
		&p.DocumentoNombre, &p.DocumentoTipo, &p.TieneDocumento,
	)
	if err != nil {
		return p, err
	}
	if len(fecha) >= 10 {
		p.FechaPago = fecha[:10]
	} else {
		p.FechaPago = fecha
	}
	return p, nil
}
