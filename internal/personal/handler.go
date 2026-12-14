package personal

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type Rol struct {
	ID          uuid.UUID `json:"id"`
	Nombre      string    `json:"nombre"`
	Descripcion string    `json:"descripcion"`
}

type Miembro struct {
	ID             uuid.UUID       `json:"id"`
	RolID          uuid.UUID       `json:"rolId"`
	RolNombre      string          `json:"rolNombre"`
	SucursalID     *uuid.UUID      `json:"sucursalId,omitempty"`
	SucursalNombre string          `json:"sucursalNombre,omitempty"`
	Nombre         string          `json:"nombre"`
	Telefono       string          `json:"telefono"`
	Ganancia       decimal.Decimal `json:"ganancia"`
	FechaIngreso   *string         `json:"fechaIngreso,omitempty"`
	DiaPago        int             `json:"diaPago"`
	FrecuenciaPago string          `json:"frecuenciaPago"`
	Activo         bool            `json:"activo"`
	ProximoPago    *string         `json:"proximoPago,omitempty"`
	DiasParaPago   int             `json:"diasParaPago"`
	EstadoPago     string          `json:"estadoPago"`
	MontoSugerido  decimal.Decimal `json:"montoSugerido"`
	UltimoPago     *string         `json:"ultimoPago,omitempty"`
	PagadoMes      bool            `json:"pagadoMes"`
}

type Handler struct {
	db         *pgxpool.Pool
	uploadsDir string
}

func NuevoHandler(db *pgxpool.Pool, uploadsDir string) *Handler {
	return &Handler{db: db, uploadsDir: uploadsDir}
}

func (h *Handler) Montar(r chi.Router) {
	r.With(plataforma.RequiereRol("dueno")).Get("/api/roles-personal", h.listarRoles)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/roles-personal", h.crearRol)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/roles-personal/{id}", h.actualizarRol)
	r.With(plataforma.RequiereRol("dueno")).Delete("/api/roles-personal/{id}", h.eliminarRol)

	r.With(plataforma.RequiereRol("dueno")).Get("/api/personal", h.listarPersonal)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/personal", h.crearPersonal)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/personal/{id}", h.actualizarPersonal)
	h.montarPagos(r)
}

func (h *Handler) listarRoles(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	rows, err := h.db.Query(r.Context(), `
		SELECT id, nombre, descripcion
		FROM roles_personal
		WHERE carniceria_id=$1
		ORDER BY nombre`, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	out := make([]Rol, 0)
	for rows.Next() {
		var x Rol
		if err := rows.Scan(&x.ID, &x.Nombre, &x.Descripcion); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, x)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearRol(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Nombre      string `json:"nombre"`
		Descripcion string `json:"descripcion"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre del rol requerido")
		return
	}
	var x Rol
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO roles_personal(carniceria_id, nombre, descripcion)
		VALUES($1,$2,$3)
		RETURNING id, nombre, descripcion`,
		s.CarniceriaID, nombre, strings.TrimSpace(body.Descripcion),
	).Scan(&x.ID, &x.Nombre, &x.Descripcion)
	if err != nil {
		if strings.Contains(err.Error(), "idx_roles_personal_nombre") {
			plataforma.ErrorJSON(w, http.StatusConflict, "ya existe un rol con ese nombre")
			return
		}
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, x)
}

func (h *Handler) actualizarRol(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Nombre      string `json:"nombre"`
		Descripcion string `json:"descripcion"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre del rol requerido")
		return
	}
	var x Rol
	err = h.db.QueryRow(r.Context(), `
		UPDATE roles_personal
		SET nombre=$1, descripcion=$2
		WHERE id=$3 AND carniceria_id=$4
		RETURNING id, nombre, descripcion`,
		nombre, strings.TrimSpace(body.Descripcion), id, s.CarniceriaID,
	).Scan(&x.ID, &x.Nombre, &x.Descripcion)
	if errors.Is(err, pgx.ErrNoRows) {
		plataforma.ErrorJSON(w, http.StatusNotFound, "rol no encontrado")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, x)
}

func (h *Handler) eliminarRol(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var usados int
	_ = h.db.QueryRow(r.Context(), `
		SELECT COUNT(*) FROM personal WHERE rol_id=$1 AND carniceria_id=$2`, id, s.CarniceriaID).Scan(&usados)
	if usados > 0 {
		plataforma.ErrorJSON(w, http.StatusConflict, "no se puede borrar: hay personas con este rol")
		return
	}
	tag, err := h.db.Exec(r.Context(), `
		DELETE FROM roles_personal WHERE id=$1 AND carniceria_id=$2`, id, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if tag.RowsAffected() == 0 {
		plataforma.ErrorJSON(w, http.StatusNotFound, "rol no encontrado")
		return
	}
	plataforma.JSON(w, http.StatusOK, map[string]string{"ok": "1"})
}

func (h *Handler) listarPersonal(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	rows, err := h.db.Query(r.Context(), `
		SELECT p.id, p.rol_id, r.nombre, p.sucursal_id, COALESCE(su.nombre, ''),
			p.nombre, p.telefono, p.ganancia, p.fecha_ingreso::text, p.dia_pago, p.frecuencia_pago, p.activo
		FROM personal p
		JOIN roles_personal r ON r.id = p.rol_id
		LEFT JOIN sucursales su ON su.id = p.sucursal_id
		WHERE p.carniceria_id=$1
		ORDER BY p.nombre`, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	out := make([]Miembro, 0)
	hoy := time.Now()
	for rows.Next() {
		m, err := escanearMiembro(rows)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		h.enriquecerPago(r, s.CarniceriaID, &m, hoy)
		out = append(out, m)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

type personalBody struct {
	RolID          uuid.UUID  `json:"rolId"`
	SucursalID     *uuid.UUID `json:"sucursalId"`
	Nombre         string     `json:"nombre"`
	Telefono       string     `json:"telefono"`
	Ganancia       string     `json:"ganancia"`
	FechaIngreso   *string    `json:"fechaIngreso"`
	DiaPago        int        `json:"diaPago"`
	FrecuenciaPago string     `json:"frecuenciaPago"`
	Activo         *bool      `json:"activo"`
}

func (h *Handler) crearPersonal(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body personalBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	if err := h.validarRol(r, s.CarniceriaID, body.RolID); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if body.SucursalID != nil {
		if err := h.validarSucursal(r, s.CarniceriaID, *body.SucursalID); err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
	}
	ganancia, err := decimal.NewFromString(strings.TrimSpace(body.Ganancia))
	if err != nil {
		ganancia = decimal.Zero
	}
	frecuencia, dia, errPago := validarPago(body.FrecuenciaPago, body.DiaPago)
	if errPago != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, errPago.Error())
		return
	}
	fecha := normalizarFecha(body.FechaIngreso)
	var id uuid.UUID
	err = h.db.QueryRow(r.Context(), `
		INSERT INTO personal(carniceria_id, rol_id, sucursal_id, nombre, telefono, ganancia, fecha_ingreso, dia_pago, frecuencia_pago)
		VALUES($1,$2,$3,$4,$5,$6,$7::date,$8,$9)
		RETURNING id`,
		s.CarniceriaID, body.RolID, body.SucursalID, nombre, strings.TrimSpace(body.Telefono),
		ganancia, fecha, dia, frecuencia,
	).Scan(&id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	m, err := h.obtenerMiembro(r, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, m)
}

func (h *Handler) actualizarPersonal(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body personalBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	nombre := strings.TrimSpace(body.Nombre)
	if nombre == "" {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre requerido")
		return
	}
	if err := h.validarRol(r, s.CarniceriaID, body.RolID); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	if body.SucursalID != nil {
		if err := h.validarSucursal(r, s.CarniceriaID, *body.SucursalID); err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
	}
	ganancia, err := decimal.NewFromString(strings.TrimSpace(body.Ganancia))
	if err != nil {
		ganancia = decimal.Zero
	}
	frecuencia, dia, errPago := validarPago(body.FrecuenciaPago, body.DiaPago)
	if errPago != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, errPago.Error())
		return
	}
	fecha := normalizarFecha(body.FechaIngreso)
	activo := true
	if body.Activo != nil {
		activo = *body.Activo
	}
	tag, err := h.db.Exec(r.Context(), `
		UPDATE personal
		SET rol_id=$1, sucursal_id=$2, nombre=$3, telefono=$4, ganancia=$5,
			fecha_ingreso=$6::date, dia_pago=$7, frecuencia_pago=$8, activo=$9
		WHERE id=$10 AND carniceria_id=$11`,
		body.RolID, body.SucursalID, nombre, strings.TrimSpace(body.Telefono),
		ganancia, fecha, dia, frecuencia, activo, id, s.CarniceriaID,
	)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if tag.RowsAffected() == 0 {
		plataforma.ErrorJSON(w, http.StatusNotFound, "persona no encontrada")
		return
	}
	m, err := h.obtenerMiembro(r, s.CarniceriaID, id)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, m)
}

func (h *Handler) enriquecerPago(r *http.Request, carniceriaID uuid.UUID, m *Miembro, hoy time.Time) {
	m.MontoSugerido = montoSugerido(m.Ganancia, m.FrecuenciaPago)
	ultimo := h.ultimoPagoFecha(r, carniceriaID, m.ID)
	if ultimo != nil {
		u := ultimo.Format("2006-01-02")
		m.UltimoPago = &u
	}
	proxima, _ := proximoPagoDesde(hoy, m.DiaPago, m.FrecuenciaPago, ultimo)
	p := proxima.Format("2006-01-02")
	m.ProximoPago = &p
	dias := diasEntre(hoy, proxima)
	m.DiasParaPago = dias
	switch {
	case dias > 0:
		m.EstadoPago = "faltan"
	case dias == 0:
		m.EstadoPago = "hoy"
	default:
		m.EstadoPago = "vencido"
		m.DiasParaPago = -dias
	}
	m.PagadoMes = mesPagado(hoy, m.DiaPago, m.FrecuenciaPago, ultimo)
}

func (h *Handler) validarRol(r *http.Request, carniceriaID, rolID uuid.UUID) error {
	var ok bool
	_ = h.db.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM roles_personal WHERE id=$1 AND carniceria_id=$2)`,
		rolID, carniceriaID).Scan(&ok)
	if !ok {
		return errors.New("rol inválido")
	}
	return nil
}

func (h *Handler) validarSucursal(r *http.Request, carniceriaID, sucursalID uuid.UUID) error {
	var ok bool
	_ = h.db.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM sucursales WHERE id=$1 AND carniceria_id=$2)`,
		sucursalID, carniceriaID).Scan(&ok)
	if !ok {
		return errors.New("sucursal inválida")
	}
	return nil
}

func (h *Handler) obtenerMiembro(r *http.Request, carniceriaID, id uuid.UUID) (Miembro, error) {
	row := h.db.QueryRow(r.Context(), `
		SELECT p.id, p.rol_id, r.nombre, p.sucursal_id, COALESCE(su.nombre, ''),
			p.nombre, p.telefono, p.ganancia, p.fecha_ingreso::text, p.dia_pago, p.frecuencia_pago, p.activo
		FROM personal p
		JOIN roles_personal r ON r.id = p.rol_id
		LEFT JOIN sucursales su ON su.id = p.sucursal_id
		WHERE p.id=$1 AND p.carniceria_id=$2`, id, carniceriaID)
	m, err := escanearMiembro(row)
	if err != nil {
		return m, err
	}
	h.enriquecerPago(r, carniceriaID, &m, time.Now())
	return m, nil
}

type escanner interface {
	Scan(dest ...any) error
}

func escanearMiembro(row escanner) (Miembro, error) {
	var m Miembro
	var fecha *string
	var sucID *uuid.UUID
	err := row.Scan(
		&m.ID, &m.RolID, &m.RolNombre, &sucID, &m.SucursalNombre,
		&m.Nombre, &m.Telefono, &m.Ganancia, &fecha, &m.DiaPago, &m.FrecuenciaPago, &m.Activo,
	)
	if err != nil {
		return m, err
	}
	m.SucursalID = sucID
	if fecha != nil && *fecha != "" {
		f := (*fecha)[:10]
		m.FechaIngreso = &f
	}
	return m, nil
}

func validarPago(frecuencia string, dia int) (string, int, error) {
	f := strings.ToLower(strings.TrimSpace(frecuencia))
	if f == "" {
		f = "mensual"
	}
	if f != "mensual" && f != "quincenal" {
		return "", 0, errors.New("frecuencia debe ser mensual o quincenal")
	}
	max := 31
	if f == "quincenal" {
		max = 15
	}
	if dia < 1 || dia > max {
		if f == "quincenal" {
			return "", 0, errors.New("para pago quincenal elija un día entre 1 y 15")
		}
		return "", 0, errors.New("para pago mensual elija un día entre 1 y 31")
	}
	return f, dia, nil
}

func normalizarFecha(f *string) any {
	if f == nil {
		return nil
	}
	v := strings.TrimSpace(*f)
	if v == "" {
		return nil
	}
	if len(v) >= 10 {
		return v[:10]
	}
	return v
}

func validarArchivo(nombre, contentType string) (tipo string, ext string, err error) {
	lower := strings.ToLower(nombre)
	switch {
	case strings.HasSuffix(lower, ".pdf"):
		return "pdf", ".pdf", nil
	case strings.HasSuffix(lower, ".png"):
		return "image", ".png", nil
	case strings.HasSuffix(lower, ".jpg"), strings.HasSuffix(lower, ".jpeg"):
		return "image", ".jpg", nil
	case strings.HasSuffix(lower, ".webp"):
		return "image", ".webp", nil
	}
	ct := strings.ToLower(contentType)
	if strings.Contains(ct, "pdf") {
		return "pdf", ".pdf", nil
	}
	if strings.HasPrefix(ct, "image/") {
		return "image", ".jpg", nil
	}
	return "", "", errors.New("solo se permiten imágenes (jpg, png, webp) o PDF")
}
