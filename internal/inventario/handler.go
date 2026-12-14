package inventario

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/sucursales"
	"github.com/shopspring/decimal"
)

type Producto struct {
	ID          uuid.UUID       `json:"id"`
	Nombre      string          `json:"nombre"`
	Categoria   string          `json:"categoria"`
	Unidad      string          `json:"unidad"`
	PrecioVenta decimal.Decimal `json:"precioVenta"`
	Activo      bool            `json:"activo"`
}

type Existencia struct {
	ProductoID    uuid.UUID        `json:"productoId"`
	Nombre        string           `json:"nombre"`
	Categoria     string           `json:"categoria"`
	Unidad        string           `json:"unidad"`
	PrecioVenta   decimal.Decimal  `json:"precioVenta"`
	Cantidad      decimal.Decimal  `json:"cantidad"`
	CostoPromedio *decimal.Decimal `json:"costoPromedio,omitempty"`
}

type Entrada struct {
	ID              uuid.UUID       `json:"id"`
	SucursalID      uuid.UUID       `json:"sucursalId"`
	ProductoID      uuid.UUID       `json:"productoId"`
	ProductoNombre  string          `json:"productoNombre"`
	ProveedorID     *uuid.UUID      `json:"proveedorId,omitempty"`
	ProveedorNombre string          `json:"proveedorNombre,omitempty"`
	Cantidad        decimal.Decimal `json:"cantidad"`
	CostoUnitario   decimal.Decimal `json:"costoUnitario"`
	Monto           decimal.Decimal `json:"monto"`
	Nota            string          `json:"nota"`
	CreadaEn        string          `json:"creadaEn"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/productos", h.listarProductos)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/productos", h.crearProducto)
	r.With(plataforma.RequiereRol("dueno")).Put("/api/productos/{id}", h.actualizarProducto)
	r.Get("/api/existencias", h.listarExistencias)
	r.With(plataforma.RequiereRol("dueno")).Post("/api/entradas", h.crearEntrada)
	r.With(plataforma.RequiereRol("dueno")).Get("/api/entradas/resumen", h.resumenEntradas)
	r.With(plataforma.RequiereRol("dueno")).Get("/api/entradas", h.listarEntradas)
}

func (h *Handler) listarProductos(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	rows, err := h.db.Query(r.Context(), `
		SELECT id, nombre, categoria, unidad, precio_venta, activo
		FROM productos WHERE carniceria_id=$1 ORDER BY nombre`, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []Producto
	for rows.Next() {
		var p Producto
		if err := rows.Scan(&p.ID, &p.Nombre, &p.Categoria, &p.Unidad, &p.PrecioVenta, &p.Activo); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		out = append(out, p)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearProducto(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		Nombre      string          `json:"nombre"`
		Categoria   string          `json:"categoria"`
		Unidad      string          `json:"unidad"`
		PrecioVenta decimal.Decimal `json:"precioVenta"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if err := validarProducto(body.Nombre, body.Categoria, body.Unidad, body.PrecioVenta); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	var p Producto
	err := h.db.QueryRow(r.Context(), `
		INSERT INTO productos(carniceria_id, nombre, categoria, unidad, precio_venta)
		VALUES($1,$2,$3,$4,$5)
		RETURNING id, nombre, categoria, unidad, precio_venta, activo`,
		s.CarniceriaID, strings.TrimSpace(body.Nombre), body.Categoria, body.Unidad, body.PrecioVenta,
	).Scan(&p.ID, &p.Nombre, &p.Categoria, &p.Unidad, &p.PrecioVenta, &p.Activo)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, p)
}

func (h *Handler) actualizarProducto(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var body struct {
		Nombre      string          `json:"nombre"`
		Categoria   string          `json:"categoria"`
		Unidad      string          `json:"unidad"`
		PrecioVenta decimal.Decimal `json:"precioVenta"`
		Activo      *bool           `json:"activo"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if err := validarProducto(body.Nombre, body.Categoria, body.Unidad, body.PrecioVenta); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
		return
	}
	activo := true
	if body.Activo != nil {
		activo = *body.Activo
	}
	var p Producto
	err = h.db.QueryRow(r.Context(), `
		UPDATE productos SET nombre=$1, categoria=$2, unidad=$3, precio_venta=$4, activo=$5
		WHERE id=$6 AND carniceria_id=$7
		RETURNING id, nombre, categoria, unidad, precio_venta, activo`,
		strings.TrimSpace(body.Nombre), body.Categoria, body.Unidad, body.PrecioVenta, activo, id, s.CarniceriaID,
	).Scan(&p.ID, &p.Nombre, &p.Categoria, &p.Unidad, &p.PrecioVenta, &p.Activo)
	if errors.Is(err, pgx.ErrNoRows) {
		plataforma.ErrorJSON(w, http.StatusNotFound, "producto no encontrado")
		return
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusOK, p)
}

func (h *Handler) listarExistencias(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	sucursalID := s.SucursalActiva
	if q := r.URL.Query().Get("sucursalId"); q != "" {
		id, err := uuid.Parse(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "sucursal inválida")
			return
		}
		sucursalID = id
	}
	if !sucursales.PuedeUsarSucursal(r.Context(), h.db, s, sucursalID) {
		plataforma.ErrorJSON(w, http.StatusForbidden, "sucursal no permitida")
		return
	}
	rows, err := h.db.Query(r.Context(), `
		SELECT p.id, p.nombre, p.categoria, p.unidad, p.precio_venta,
		       COALESCE(e.cantidad,0), COALESCE(e.costo_promedio,0)
		FROM productos p
		LEFT JOIN existencias e ON e.producto_id=p.id AND e.sucursal_id=$1
		WHERE p.carniceria_id=$2 AND p.activo=TRUE
		ORDER BY p.nombre`, sucursalID, s.CarniceriaID)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []Existencia
	for rows.Next() {
		var x Existencia
		var costo decimal.Decimal
		if err := rows.Scan(&x.ProductoID, &x.Nombre, &x.Categoria, &x.Unidad, &x.PrecioVenta, &x.Cantidad, &costo); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if s.Rol == "dueno" {
			x.CostoPromedio = &costo
		}
		out = append(out, x)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crearEntrada(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var body struct {
		SucursalID    uuid.UUID       `json:"sucursalId"`
		ProductoID    uuid.UUID       `json:"productoId"`
		ProveedorID   *uuid.UUID      `json:"proveedorId"`
		Cantidad      decimal.Decimal `json:"cantidad"`
		CostoUnitario decimal.Decimal `json:"costoUnitario"`
		Nota          string          `json:"nota"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if body.Cantidad.LessThanOrEqual(decimal.Zero) || body.CostoUnitario.IsNegative() {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "cantidad y costo inválidos")
		return
	}
	if !sucursales.PuedeUsarSucursal(r.Context(), h.db, s, body.SucursalID) {
		plataforma.ErrorJSON(w, http.StatusForbidden, "sucursal no permitida")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback(r.Context())

	var pertenece bool
	if err := tx.QueryRow(r.Context(), `
		SELECT EXISTS(SELECT 1 FROM productos WHERE id=$1 AND carniceria_id=$2 AND activo=TRUE)`,
		body.ProductoID, s.CarniceriaID).Scan(&pertenece); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if !pertenece {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "producto inválido")
		return
	}
	if body.ProveedorID != nil {
		var okProv bool
		if err := tx.QueryRow(r.Context(), `
			SELECT EXISTS(SELECT 1 FROM proveedores WHERE id=$1 AND carniceria_id=$2 AND activo=TRUE)`,
			*body.ProveedorID, s.CarniceriaID).Scan(&okProv); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if !okProv {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "proveedor inválido")
			return
		}
	}

	var cantActual, costoActual decimal.Decimal
	err = tx.QueryRow(r.Context(), `
		SELECT cantidad, costo_promedio FROM existencias
		WHERE sucursal_id=$1 AND producto_id=$2 FOR UPDATE`,
		body.SucursalID, body.ProductoID,
	).Scan(&cantActual, &costoActual)
	if errors.Is(err, pgx.ErrNoRows) {
		cantActual = decimal.Zero
		costoActual = decimal.Zero
		err = nil
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	nuevaCant := cantActual.Add(body.Cantidad)
	var nuevoCosto decimal.Decimal
	if nuevaCant.IsZero() {
		nuevoCosto = decimal.Zero
	} else {
		total := cantActual.Mul(costoActual).Add(body.Cantidad.Mul(body.CostoUnitario))
		nuevoCosto = total.Div(nuevaCant).Round(4)
	}

	if _, err := tx.Exec(r.Context(), `
		INSERT INTO existencias(sucursal_id, producto_id, cantidad, costo_promedio)
		VALUES($1,$2,$3,$4)
		ON CONFLICT (sucursal_id, producto_id)
		DO UPDATE SET cantidad=EXCLUDED.cantidad, costo_promedio=EXCLUDED.costo_promedio`,
		body.SucursalID, body.ProductoID, nuevaCant, nuevoCosto); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	var e Entrada
	err = tx.QueryRow(r.Context(), `
		INSERT INTO entradas(carniceria_id, sucursal_id, producto_id, usuario_id, cantidad, costo_unitario, nota, proveedor_id)
		VALUES($1,$2,$3,$4,$5,$6,$7,$8)
		RETURNING id, sucursal_id, producto_id, proveedor_id, cantidad, costo_unitario, nota, creada_en::text`,
		s.CarniceriaID, body.SucursalID, body.ProductoID, s.UsuarioID, body.Cantidad, body.CostoUnitario,
		strings.TrimSpace(body.Nota), body.ProveedorID,
	).Scan(&e.ID, &e.SucursalID, &e.ProductoID, &e.ProveedorID, &e.Cantidad, &e.CostoUnitario, &e.Nota, &e.CreadaEn)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	plataforma.JSON(w, http.StatusCreated, e)
}

func (h *Handler) listarEntradas(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	q := r.URL.Query()

	args := []any{s.CarniceriaID}
	where := "WHERE e.carniceria_id=$1"
	limit := "LIMIT 100"

	if pid := q.Get("proveedorId"); pid != "" {
		id, err := uuid.Parse(pid)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "proveedor inválido")
			return
		}
		args = append(args, id)
		where += fmt.Sprintf(" AND e.proveedor_id=$%d", len(args))
	}

	if q.Get("año") != "" || q.Get("mes") != "" {
		año, mes, err := ParseAñoMes(q)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
		desde, hasta, err := RangoMes(año, mes)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusBadRequest, err.Error())
			return
		}
		args = append(args, desde)
		where += fmt.Sprintf(" AND e.creada_en >= $%d", len(args))
		args = append(args, hasta)
		where += fmt.Sprintf(" AND e.creada_en < $%d", len(args))
		limit = "LIMIT 500"
	}

	query := fmt.Sprintf(`
		SELECT e.id, e.sucursal_id, e.producto_id, COALESCE(pr.nombre, ''),
		       e.proveedor_id, COALESCE(pv.nombre, ''),
		       e.cantidad, e.costo_unitario, e.nota, e.creada_en::text
		FROM entradas e
		JOIN productos pr ON pr.id = e.producto_id
		LEFT JOIN proveedores pv ON pv.id = e.proveedor_id
		%s
		ORDER BY e.creada_en DESC
		%s`, where, limit)

	rows, err := h.db.Query(r.Context(), query, args...)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	out := make([]Entrada, 0)
	for rows.Next() {
		var e Entrada
		if err := rows.Scan(&e.ID, &e.SucursalID, &e.ProductoID, &e.ProductoNombre,
			&e.ProveedorID, &e.ProveedorNombre, &e.Cantidad, &e.CostoUnitario, &e.Nota, &e.CreadaEn); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		e.Monto = e.Cantidad.Mul(e.CostoUnitario)
		out = append(out, e)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func validarProducto(nombre, categoria, unidad string, precio decimal.Decimal) error {
	if strings.TrimSpace(nombre) == "" {
		return errors.New("nombre requerido")
	}
	switch categoria {
	case "res", "cerdo", "pollo", "embutido", "preparado", "otro":
	default:
		return errors.New("categoría inválida")
	}
	if unidad != "kg" && unidad != "unidad" {
		return errors.New("unidad inválida")
	}
	if precio.IsNegative() {
		return errors.New("precio inválido")
	}
	return nil
}
