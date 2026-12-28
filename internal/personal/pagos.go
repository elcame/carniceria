package personal

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/acceso"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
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

type pagoOrden struct {
	p      Pago
	fecha  string
	creado time.Time
}

func (h *Handler) montarPagos(r chi.Router) {
	ver := acceso.Entrar(h.db, acceso.Nomina)
	cambiar := acceso.Modificar(h.db, acceso.Nomina)
	r.With(cambiar).Post("/api/personal/pagos/{pagoId}/documento", h.subirDocumentoPago)
	r.With(ver).Get("/api/personal/pagos/{pagoId}/documento", h.descargarDocumentoPago)
	r.With(cambiar).Delete("/api/personal/pagos/{pagoId}", h.eliminarPago)
	r.With(ver).Get("/api/personal/{id}/pagos", h.listarPagos)
	r.With(cambiar).Post("/api/personal/{id}/pagos", h.crearPago)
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
	docs, err := h.db.Donde(r.Context(), "personalPagos", "personalId", personalID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	filas := make([]pagoOrden, 0)
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() {
			continue
		}
		filas = append(filas, pagoOrden{
			p:      pagoDe(tienda.ID(doc), m),
			fecha:  tienda.Dia(m, "fechaPago"),
			creado: tienda.Fecha(m, "creadoEn"),
		})
	}
	sort.Slice(filas, func(i, j int) bool {
		if filas[i].fecha != filas[j].fecha {
			return filas[i].fecha > filas[j].fecha
		}
		return filas[i].creado.After(filas[j].creado)
	})
	out := make([]Pago, 0, len(filas))
	for _, f := range filas {
		out = append(out, f.p)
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
		Periodo   string `json:"periodo"`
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

	id := uuid.New()
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		persona, err := tienda.TxLeer(tx, h.db.Ref("personal", personalID.String()))
		if err != nil {
			return err
		}
		if persona == nil || tienda.Cadena(persona, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "persona no encontrada"}
		}
		nombrePersona := tienda.Cadena(persona, "nombre")
		dia := tienda.Entero(persona, "diaPago")
		frecuencia := tienda.Cadena(persona, "frecuenciaPago")
		nota := strings.TrimSpace(body.Nota)
		periodos, err := periodosEnTx(tx, h.db, s.CarniceriaID, personalID)
		if err != nil {
			return err
		}
		proxima, _ := proximoPagoDesde(time.Now(), dia, frecuencia, periodos)
		objetivo, err := validarPeriodoAPagar(body.Periodo, proxima, periodos)
		if errors.Is(err, errPeriodoYaPagado) {
			return falloHTTP{http.StatusConflict, "Ese periodo ya está pagado"}
		}
		if errors.Is(err, errPeriodoNoCoincide) {
			return falloHTTP{http.StatusConflict, "Ese periodo ya no está pendiente. Actualice la nómina e intente de nuevo."}
		}
		if err != nil {
			return falloHTTP{http.StatusBadRequest, err.Error()}
		}
		etiqueta := etiquetaPeriodo(objetivo, frecuencia, dia)
		periodoFecha := objetivo.Format("2006-01-02")
		if err := tx.Set(h.db.Ref("personalPagos", id.String()), map[string]any{
			"carniceriaId":    s.CarniceriaID.String(),
			"personalId":      personalID.String(),
			"fechaPago":       fecha,
			"monto":           tienda.Texto(monto),
			"periodoEtiqueta": etiqueta,
			"periodoFecha":    periodoFecha,
			"nota":            nota,
			"documentoRuta":   "",
			"documentoNombre": "",
			"documentoTipo":   "",
			"creadoEn":        time.Now(),
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionCrear,
			auditoria.EntidadPagoPersonal,
			auditoria.IDPtr(id),
			fmt.Sprintf("%s registró un pago de %s a %s", auditoria.NombreActor(s), auditoria.FormatearPesos(monto), nombrePersona),
			nil,
			map[string]any{
				"empleado":     nombrePersona,
				"monto":        monto.String(),
				"fechaPago":    fecha,
				"periodo":      etiqueta,
				"periodoFecha": periodoFecha,
				"nota":         nota,
			},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	p, err := h.obtenerPago(r, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, p)
}

func (h *Handler) eliminarPago(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	pagoID, err := uuid.Parse(chi.URLParam(r, "pagoId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var ruta string
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		pago, err := tienda.TxLeer(tx, h.db.Ref("personalPagos", pagoID.String()))
		if err != nil {
			return err
		}
		if pago == nil || tienda.Cadena(pago, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "pago no encontrado"}
		}
		personalID := tienda.UUID(pago, "personalId")
		persona, err := tienda.TxLeer(tx, h.db.Ref("personal", personalID.String()))
		if err != nil {
			return err
		}
		if persona == nil {
			return falloHTTP{http.StatusNotFound, "pago no encontrado"}
		}
		monto := tienda.Dinero(pago, "monto")
		etiqueta := tienda.Cadena(pago, "periodoEtiqueta")
		periodoFecha := tienda.Dia(pago, "periodoFecha")
		fechaPago := tienda.Dia(pago, "fechaPago")
		ruta = tienda.Cadena(pago, "documentoRuta")
		nombrePersona := tienda.Cadena(persona, "nombre")
		if err := tx.Delete(h.db.Ref("personalPagos", pagoID.String())); err != nil {
			return err
		}
		periodo := etiqueta
		if periodo == "" {
			periodo = fechaPago
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionEliminar,
			auditoria.EntidadPagoPersonal,
			auditoria.IDPtr(pagoID),
			fmt.Sprintf("%s eliminó un pago de %s a %s (%s)", auditoria.NombreActor(s), auditoria.FormatearPesos(monto), nombrePersona, periodo),
			map[string]any{
				"empleado":     nombrePersona,
				"monto":        monto.String(),
				"fechaPago":    fechaPago,
				"periodo":      etiqueta,
				"periodoFecha": periodoFecha,
			},
			nil,
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	if ruta != "" {
		_ = h.archivos.Borrar(r.Context(), ruta)
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "1"})
}

func (h *Handler) subirDocumentoPago(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	pagoID, err := uuid.Parse(chi.URLParam(r, "pagoId"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	pago, err := h.db.Leer(r.Context(), "personalPagos", pagoID.String())
	if err != nil || pago == nil || tienda.Cadena(pago, "carniceriaId") != s.CarniceriaID.String() {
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
	nombreArchivo := fmt.Sprintf("pago_%s_%d%s", pagoID.String(), time.Now().Unix(), ext)
	ruta := "personal/pagos/" + pagoID.String() + "/" + nombreArchivo
	tipoContenido := "application/octet-stream"
	if tipo == "pdf" {
		tipoContenido = "application/pdf"
	} else if tipo == "image" {
		tipoContenido = "image/jpeg"
	}
	if err := h.archivos.Guardar(r.Context(), ruta, tipoContenido, file); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, "no se pudo guardar el archivo")
		return
	}
	var rutaVieja string
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		actual, err := tienda.TxLeer(tx, h.db.Ref("personalPagos", pagoID.String()))
		if err != nil {
			return err
		}
		if actual == nil || tienda.Cadena(actual, "carniceriaId") != s.CarniceriaID.String() {
			return errors.New("pago no encontrado")
		}
		personalID := tienda.UUID(actual, "personalId")
		persona, err := tienda.TxLeer(tx, h.db.Ref("personal", personalID.String()))
		if err != nil {
			return err
		}
		if persona == nil {
			return errors.New("pago no encontrado")
		}
		rutaVieja = tienda.Cadena(actual, "documentoRuta")
		docViejo := tienda.Cadena(actual, "documentoNombre")
		nombrePersona := tienda.Cadena(persona, "nombre")
		if err := tx.Update(h.db.Ref("personalPagos", pagoID.String()), []firestore.Update{
			{Path: "documentoRuta", Value: ruta},
			{Path: "documentoNombre", Value: header.Filename},
			{Path: "documentoTipo", Value: tipo},
		}); err != nil {
			return err
		}
		var ant any
		if docViejo != "" {
			ant = map[string]any{"documentoNombre": docViejo}
		}
		ev := auditoria.DesdeSesion(
			s,
			auditoria.AccionModificar,
			auditoria.EntidadPagoPersonal,
			auditoria.IDPtr(pagoID),
			fmt.Sprintf("%s adjuntó soporte al pago de %s", auditoria.NombreActor(s), nombrePersona),
			ant,
			map[string]any{"documentoNombre": header.Filename},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		_ = h.archivos.Borrar(r.Context(), ruta)
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if rutaVieja != "" && rutaVieja != ruta {
		_ = h.archivos.Borrar(r.Context(), rutaVieja)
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
	pago, err := h.db.Leer(r.Context(), "personalPagos", pagoID.String())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if pago == nil || tienda.Cadena(pago, "carniceriaId") != s.CarniceriaID.String() {
		plataforma.ErrorJSON(w, http.StatusNotFound, "documento no encontrado")
		return
	}
	ruta := tienda.Cadena(pago, "documentoRuta")
	nombre := tienda.Cadena(pago, "documentoNombre")
	tipo := tienda.Cadena(pago, "documentoTipo")
	if ruta == "" {
		plataforma.ErrorJSON(w, http.StatusNotFound, "documento no encontrado")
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
	lector, err := h.archivos.Abrir(r.Context(), ruta)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusNotFound, "documento no encontrado")
		return
	}
	defer lector.Close()
	_, _ = io.Copy(w, lector)
}

func (h *Handler) validarPersonal(r *http.Request, carniceriaID, personalID uuid.UUID) error {
	m, err := h.db.Leer(r.Context(), "personal", personalID.String())
	if err != nil || m == nil || tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return errors.New("persona no encontrada")
	}
	return nil
}

func (h *Handler) periodosPagados(r *http.Request, carniceriaID, personalID uuid.UUID) ([]time.Time, error) {
	docs, err := h.db.Donde(r.Context(), "personalPagos", "personalId", personalID.String())
	if err != nil {
		return nil, err
	}
	return periodosDe(docs, carniceriaID), nil
}

func periodosEnTx(tx *firestore.Transaction, db *tienda.Cliente, carniceriaID, personalID uuid.UUID) ([]time.Time, error) {
	docs, err := tienda.TxTodos(tx, db.Col("personalPagos").Where("personalId", "==", personalID.String()))
	if err != nil {
		return nil, err
	}
	return periodosDe(docs, carniceriaID), nil
}

func periodosDe(docs []*firestore.DocumentSnapshot, carniceriaID uuid.UUID) []time.Time {
	vistos := map[string]struct{}{}
	out := make([]time.Time, 0)
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
			continue
		}
		dia := tienda.Dia(m, "periodoFecha")
		if dia == "" {
			continue
		}
		if _, ok := vistos[dia]; ok {
			continue
		}
		t, ok := parseDiaUTC(dia)
		if !ok {
			continue
		}
		vistos[dia] = struct{}{}
		out = append(out, t)
	}
	return out
}

func (h *Handler) ultimoPagoFecha(r *http.Request, carniceriaID, personalID uuid.UUID) *time.Time {
	docs, err := h.db.Donde(r.Context(), "personalPagos", "personalId", personalID.String())
	if err != nil {
		return nil
	}
	var ultimo *time.Time
	var clave string
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
			continue
		}
		dia := tienda.Dia(m, "fechaPago")
		t, ok := parseDiaUTC(dia)
		if !ok {
			continue
		}
		if ultimo == nil || dia > clave {
			copia := t
			ultimo = &copia
			clave = dia
		}
	}
	return ultimo
}

func (h *Handler) obtenerPago(r *http.Request, carniceriaID, id uuid.UUID) (Pago, error) {
	m, err := h.db.Leer(r.Context(), "personalPagos", id.String())
	if err != nil {
		return Pago{}, err
	}
	if m == nil || tienda.Cadena(m, "carniceriaId") != carniceriaID.String() {
		return Pago{}, errors.New("pago no encontrado")
	}
	return pagoDe(id, m), nil
}

func pagoDe(id uuid.UUID, m map[string]any) Pago {
	p := Pago{
		ID:              id,
		PersonalID:      tienda.UUID(m, "personalId"),
		FechaPago:       tienda.Dia(m, "fechaPago"),
		Monto:           tienda.Dinero(m, "monto"),
		PeriodoEtiqueta: tienda.Cadena(m, "periodoEtiqueta"),
		Nota:            tienda.Cadena(m, "nota"),
		DocumentoNombre: tienda.Cadena(m, "documentoNombre"),
		DocumentoTipo:   tienda.Cadena(m, "documentoTipo"),
		TieneDocumento:  tienda.Cadena(m, "documentoRuta") != "",
	}
	return p
}
