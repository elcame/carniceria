package preparacion

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/shopspring/decimal"
)

type InsumoReq struct {
	ProductoID uuid.UUID       `json:"productoId"`
	Peso       decimal.Decimal `json:"peso"`
}

type CrearReq struct {
	Insumos              []InsumoReq     `json:"insumos"`
	ProductoResultadoID  *uuid.UUID      `json:"productoResultadoId"`
	NuevoProductoNombre  string          `json:"nuevoProductoNombre"`
	NuevoProductoPrecio  decimal.Decimal `json:"nuevoProductoPrecio"`
	PesoResultado        decimal.Decimal `json:"pesoResultado"`
	ActualizarPrecioVenta *bool          `json:"actualizarPrecioVenta"`
	PrecioVenta          decimal.Decimal `json:"precioVenta"`
}

type Vista struct {
	ID                   uuid.UUID        `json:"id"`
	ProductoResultadoID  uuid.UUID        `json:"productoResultadoId"`
	PesoResultado         decimal.Decimal  `json:"pesoResultado"`
	MermaKg              decimal.Decimal  `json:"mermaKg"`
	CostoSugerido        *decimal.Decimal `json:"costoSugerido,omitempty"`
	PrecioVentaAplicado  decimal.Decimal  `json:"precioVentaAplicado"`
	CreadaEn             string           `json:"creadaEn"`
}

type Handler struct {
	db *pgxpool.Pool
}

func NuevoHandler(db *pgxpool.Pool) *Handler {
	return &Handler{db: db}
}

func (h *Handler) Montar(r chi.Router) {
	r.Get("/api/preparaciones", h.listar)
	r.Post("/api/preparaciones", h.crear)
}

func (h *Handler) listar(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	rows, err := h.db.Query(r.Context(), `
		SELECT id, producto_resultado_id, peso_resultado, merma_kg, costo_sugerido, precio_venta_aplicado, creada_en::text
		FROM preparaciones
		WHERE carniceria_id=$1 AND sucursal_id=$2
		ORDER BY creada_en DESC LIMIT 100`, s.CarniceriaID, s.SucursalActiva)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()
	var out []Vista
	for rows.Next() {
		var v Vista
		var costo decimal.Decimal
		if err := rows.Scan(&v.ID, &v.ProductoResultadoID, &v.PesoResultado, &v.MermaKg, &costo, &v.PrecioVentaAplicado, &v.CreadaEn); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if s.Rol == "dueno" {
			v.CostoSugerido = &costo
		}
		out = append(out, v)
	}
	plataforma.JSON(w, http.StatusOK, out)
}

func (h *Handler) crear(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	var req CrearReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	if len(req.Insumos) == 0 || req.PesoResultado.LessThanOrEqual(decimal.Zero) {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "insumos y peso resultado requeridos")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer tx.Rollback(r.Context())

	type insumoOK struct {
		ProductoID uuid.UUID
		Peso       decimal.Decimal
		Costo      decimal.Decimal
	}
	var insumosOK []insumoOK
	pesoInsumos := decimal.Zero
	costoTotal := decimal.Zero
	for _, in := range req.Insumos {
		if in.Peso.LessThanOrEqual(decimal.Zero) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "peso de insumo inválido")
			return
		}
		var cant, costo decimal.Decimal
		err := tx.QueryRow(r.Context(), `
			SELECT e.cantidad, e.costo_promedio
			FROM existencias e
			JOIN productos p ON p.id=e.producto_id
			WHERE e.sucursal_id=$1 AND e.producto_id=$2 AND p.carniceria_id=$3
			FOR UPDATE`, s.SucursalActiva, in.ProductoID, s.CarniceriaID,
		).Scan(&cant, &costo)
		if errors.Is(err, pgx.ErrNoRows) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "existencia insuficiente")
			return
		}
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		if cant.LessThan(in.Peso) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "existencia insuficiente")
			return
		}
		nueva := cant.Sub(in.Peso)
		if _, err := tx.Exec(r.Context(), `
			UPDATE existencias SET cantidad=$1 WHERE sucursal_id=$2 AND producto_id=$3`,
			nueva, s.SucursalActiva, in.ProductoID); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		pesoInsumos = pesoInsumos.Add(in.Peso)
		costoTotal = costoTotal.Add(in.Peso.Mul(costo))
		insumosOK = append(insumosOK, insumoOK{ProductoID: in.ProductoID, Peso: in.Peso, Costo: costo})
	}

	if req.PesoResultado.GreaterThan(pesoInsumos) {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "el peso resultado no puede superar los insumos")
		return
	}
	merma := pesoInsumos.Sub(req.PesoResultado)
	sugerido := decimal.Zero
	if req.PesoResultado.GreaterThan(decimal.Zero) {
		sugerido = costoTotal.Div(req.PesoResultado).Round(4)
	}

	var productoID uuid.UUID
	precioAplicado := req.PrecioVenta
	if req.ProductoResultadoID != nil {
		productoID = *req.ProductoResultadoID
		var precioActual decimal.Decimal
		err := tx.QueryRow(r.Context(), `
			SELECT precio_venta FROM productos
			WHERE id=$1 AND carniceria_id=$2 AND activo=TRUE`, productoID, s.CarniceriaID,
		).Scan(&precioActual)
		if errors.Is(err, pgx.ErrNoRows) {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "producto resultado inválido")
			return
		}
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		precioAplicado = precioActual
		if req.ActualizarPrecioVenta != nil && *req.ActualizarPrecioVenta {
			if req.PrecioVenta.IsNegative() {
				plataforma.ErrorJSON(w, http.StatusBadRequest, "precio de venta inválido")
				return
			}
			if _, err := tx.Exec(r.Context(), `UPDATE productos SET precio_venta=$1 WHERE id=$2`, req.PrecioVenta, productoID); err != nil {
				plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
				return
			}
			precioAplicado = req.PrecioVenta
		}
	} else {
		if strings.TrimSpace(req.NuevoProductoNombre) == "" || req.NuevoProductoPrecio.IsNegative() {
			plataforma.ErrorJSON(w, http.StatusBadRequest, "nombre y precio del nuevo producto requeridos")
			return
		}
		err := tx.QueryRow(r.Context(), `
			INSERT INTO productos(carniceria_id, nombre, categoria, unidad, precio_venta)
			VALUES($1,$2,'preparado','kg',$3) RETURNING id`,
			s.CarniceriaID, strings.TrimSpace(req.NuevoProductoNombre), req.NuevoProductoPrecio,
		).Scan(&productoID)
		if err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
		precioAplicado = req.NuevoProductoPrecio
	}

	var cantRes, costoRes decimal.Decimal
	err = tx.QueryRow(r.Context(), `
		SELECT cantidad, costo_promedio FROM existencias
		WHERE sucursal_id=$1 AND producto_id=$2 FOR UPDATE`,
		s.SucursalActiva, productoID,
	).Scan(&cantRes, &costoRes)
	if errors.Is(err, pgx.ErrNoRows) {
		cantRes = decimal.Zero
		costoRes = decimal.Zero
		err = nil
	}
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	nuevaCant := cantRes.Add(req.PesoResultado)
	nuevoCosto := sugerido
	if !cantRes.IsZero() {
		nuevoCosto = cantRes.Mul(costoRes).Add(req.PesoResultado.Mul(sugerido)).Div(nuevaCant).Round(4)
	}
	if _, err := tx.Exec(r.Context(), `
		INSERT INTO existencias(sucursal_id, producto_id, cantidad, costo_promedio)
		VALUES($1,$2,$3,$4)
		ON CONFLICT (sucursal_id, producto_id)
		DO UPDATE SET cantidad=EXCLUDED.cantidad, costo_promedio=EXCLUDED.costo_promedio`,
		s.SucursalActiva, productoID, nuevaCant, nuevoCosto); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	var v Vista
	err = tx.QueryRow(r.Context(), `
		INSERT INTO preparaciones(carniceria_id, sucursal_id, usuario_id, producto_resultado_id, peso_resultado, merma_kg, costo_sugerido, precio_venta_aplicado)
		VALUES($1,$2,$3,$4,$5,$6,$7,$8)
		RETURNING id, producto_resultado_id, peso_resultado, merma_kg, costo_sugerido, precio_venta_aplicado, creada_en::text`,
		s.CarniceriaID, s.SucursalActiva, s.UsuarioID, productoID, req.PesoResultado, merma, sugerido, precioAplicado,
	).Scan(&v.ID, &v.ProductoResultadoID, &v.PesoResultado, &v.MermaKg, &sugerido, &v.PrecioVentaAplicado, &v.CreadaEn)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	for _, in := range insumosOK {
		if _, err := tx.Exec(r.Context(), `
			INSERT INTO preparacion_insumos(preparacion_id, producto_id, peso, costo_unitario)
			VALUES($1,$2,$3,$4)`, v.ID, in.ProductoID, in.Peso, in.Costo); err != nil {
			plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
			return
		}
	}

	if err := tx.Commit(r.Context()); err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}
	if s.Rol == "dueno" {
		v.CostoSugerido = &sugerido
	}
	plataforma.JSON(w, http.StatusCreated, v)
}
