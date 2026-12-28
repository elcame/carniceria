package main

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pc/carniceria/internal/tienda"
	"github.com/shopspring/decimal"
)

func main() {
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, "postgres://carniceria:carniceria@localhost:5432/carniceria?sslmode=disable")
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	db, err := tienda.Abrir(ctx, "dianeto-carniceria", "dianeto")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Cerrar()

	existentes, err := tienda.Todos(ctx, db.Col("carnicerias").Limit(1))
	if err != nil {
		log.Fatal(err)
	}
	if len(existentes) > 0 {
		log.Fatal("firestore ya tiene una carnicería; no se migró")
	}

	n := 0
	n += copiar(ctx, pool, db, "carnicerias", `
		SELECT id::text, nombre, nit, telefono, direccion, creada_en FROM carnicerias`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"nombre": str(v[1]), "nit": str(v[2]), "telefono": str(v[3]), "direccion": str(v[4]), "creadaEn": ts(v[5]),
			}
		})
	n += copiar(ctx, pool, db, "sucursales", `
		SELECT id::text, carniceria_id::text, nombre, direccion, formato_impresion, activa, creada_en FROM sucursales`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "nombre": str(v[2]), "direccion": str(v[3]),
				"formatoImpresion": str(v[4]), "activa": boolean(v[5]), "creadaEn": ts(v[6]),
			}
		})
	n += copiar(ctx, pool, db, "usuarios", `
		SELECT id::text, carniceria_id::text, email, password_hash, nombre, rol, activo, creado_en FROM usuarios`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "email": str(v[2]), "passwordHash": str(v[3]),
				"nombre": str(v[4]), "rol": str(v[5]), "activo": boolean(v[6]), "creadoEn": ts(v[7]),
			}
		})
	n += copiar(ctx, pool, db, "usuarioSucursales", `
		SELECT usuario_id::text, sucursal_id::text FROM usuario_sucursales`,
		func(v []any) (string, map[string]any) {
			return str(v[0]) + "_" + str(v[1]), map[string]any{"usuarioId": str(v[0]), "sucursalId": str(v[1])}
		})
	n += copiar(ctx, pool, db, "productos", `
		SELECT id::text, carniceria_id::text, numero, nombre, categoria, unidad, precio_venta::text, activo, uso, creado_en FROM productos`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "numero": entero(v[2]), "nombre": str(v[3]), "categoria": str(v[4]),
				"unidad": str(v[5]), "precioVenta": str(v[6]), "activo": boolean(v[7]), "uso": str(v[8]), "creadoEn": ts(v[9]),
			}
		})
	n += copiar(ctx, pool, db, "existencias", `
		SELECT sucursal_id::text, producto_id::text, cantidad::text, costo_promedio::text FROM existencias`,
		func(v []any) (string, map[string]any) {
			return str(v[0]) + "_" + str(v[1]), map[string]any{
				"sucursalId": str(v[0]), "productoId": str(v[1]), "cantidad": str(v[2]), "costoPromedio": str(v[3]),
			}
		})
	n += copiar(ctx, pool, db, "proveedores", `
		SELECT id::text, carniceria_id::text, numero, nombre, nit, telefono, contacto, notas, activo, creado_en FROM proveedores`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "numero": entero(v[2]), "nombre": str(v[3]), "nit": str(v[4]),
				"telefono": str(v[5]), "contacto": str(v[6]), "notas": str(v[7]), "activo": boolean(v[8]), "creadoEn": ts(v[9]),
			}
		})
	n += copiar(ctx, pool, db, "entradas", `
		SELECT id::text, carniceria_id::text, sucursal_id::text, producto_id::text, usuario_id::text,
		       proveedor_id::text, cantidad::text, costo_unitario::text, nota, creada_en FROM entradas`,
		func(v []any) (string, map[string]any) {
			doc := map[string]any{
				"carniceriaId": str(v[1]), "sucursalId": str(v[2]), "productoId": str(v[3]), "usuarioId": str(v[4]),
				"cantidad": str(v[6]), "costoUnitario": str(v[7]), "nota": str(v[8]), "creadaEn": ts(v[9]),
			}
			if v[5] != nil {
				doc["proveedorId"] = str(v[5])
			}
			return str(v[0]), doc
		})
	n += copiar(ctx, pool, db, "clientes", `
		SELECT id::text, carniceria_id::text, nombre, telefono, documento, creado_en FROM clientes`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "nombre": str(v[2]), "telefono": str(v[3]), "documento": str(v[4]), "creadoEn": ts(v[5]),
			}
		})
	n += copiar(ctx, pool, db, "gastos", `
		SELECT id::text, carniceria_id::text, sucursal_id::text, usuario_id::text, categoria, monto::text, nota, nombre_empleado, fecha::text, creado_en FROM gastos`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "sucursalId": str(v[2]), "usuarioId": str(v[3]), "categoria": str(v[4]),
				"monto": str(v[5]), "nota": str(v[6]), "nombreEmpleado": str(v[7]), "fecha": dia(v[8]), "creadoEn": ts(v[9]),
			}
		})
	n += copiar(ctx, pool, db, "rolesPersonal", `
		SELECT id::text, carniceria_id::text, nombre, descripcion, creado_en FROM roles_personal`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "nombre": str(v[2]), "descripcion": str(v[3]), "creadoEn": ts(v[4]),
			}
		})
	n += copiar(ctx, pool, db, "personal", `
		SELECT id::text, carniceria_id::text, rol_id::text, sucursal_id::text, nombre, telefono, ganancia::text,
		       fecha_ingreso::text, dia_pago, frecuencia_pago, activo, usuario_id::text, creado_en FROM personal`,
		func(v []any) (string, map[string]any) {
			doc := map[string]any{
				"carniceriaId": str(v[1]), "rolId": str(v[2]), "nombre": str(v[4]), "telefono": str(v[5]),
				"ganancia": str(v[6]), "diaPago": entero(v[8]), "frecuenciaPago": str(v[9]), "activo": boolean(v[10]), "creadoEn": ts(v[12]),
			}
			if v[3] != nil {
				doc["sucursalId"] = str(v[3])
			}
			if v[7] != nil {
				doc["fechaIngreso"] = dia(v[7])
			}
			if v[11] != nil {
				doc["usuarioId"] = str(v[11])
			}
			return str(v[0]), doc
		})
	n += copiar(ctx, pool, db, "personalPagos", `
		SELECT id::text, carniceria_id::text, personal_id::text, fecha_pago::text, monto::text, periodo_etiqueta,
		       COALESCE(periodo_fecha::text, ''), nota, documento_ruta, documento_nombre, documento_tipo, creado_en
		FROM personal_pagos`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"carniceriaId": str(v[1]), "personalId": str(v[2]), "fechaPago": dia(v[3]), "monto": str(v[4]),
				"periodoEtiqueta": str(v[5]), "periodoFecha": dia(v[6]), "nota": str(v[7]),
				"documentoRuta": str(v[8]), "documentoNombre": str(v[9]), "documentoTipo": str(v[10]), "creadoEn": ts(v[11]),
			}
		})
	n += copiar(ctx, pool, db, "rolSecciones", `
		SELECT rol_id::text, seccion, puede_modificar FROM rol_secciones`,
		func(v []any) (string, map[string]any) {
			return str(v[0]) + "_" + str(v[1]), map[string]any{
				"rolId": str(v[0]), "seccion": str(v[1]), "puedeModificar": boolean(v[2]),
			}
		})

	n += migrarVentas(ctx, pool, db)
	n += migrarPreparaciones(ctx, pool, db)
	n += migrarConsecutivos(ctx, pool, db)
	n += copiar(ctx, pool, db, "auditoria", `
		SELECT id::text, carniceria_id::text, sucursal_id::text, usuario_id::text, rol, accion, entidad, entidad_id::text,
		       resumen, anterior::text, nuevo::text, creado_en FROM auditoria_eventos`,
		func(v []any) (string, map[string]any) {
			doc := map[string]any{
				"carniceriaId": str(v[1]), "usuarioId": str(v[3]), "rol": str(v[4]), "accion": str(v[5]),
				"entidad": str(v[6]), "resumen": str(v[8]), "creadoEn": ts(v[11]),
			}
			if v[2] != nil {
				doc["sucursalId"] = str(v[2])
			}
			if v[7] != nil {
				doc["entidadId"] = str(v[7])
			}
			if v[9] != nil {
				doc["anterior"] = str(v[9])
			}
			if v[10] != nil {
				doc["nuevo"] = str(v[10])
			}
			return str(v[0]), doc
		})

	fmt.Printf("documentos escritos: %d\n", n)
}

func migrarVentas(ctx context.Context, pool *pgxpool.Pool, db *tienda.Cliente) int {
	rows, err := pool.Query(ctx, `
		SELECT id::text, carniceria_id::text, sucursal_id::text, usuario_id::text, cliente_id::text,
		       consecutivo, estado, total::text, motivo_anulacion, anulada_por::text, anulada_en, creada_en
		FROM ventas`)
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()
	n := 0
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			log.Fatal(err)
		}
		id := str(vals[0])
		items := itemsDeVenta(ctx, pool, id)
		doc := map[string]any{
			"carniceriaId": str(vals[1]), "sucursalId": str(vals[2]), "usuarioId": str(vals[3]),
			"consecutivo": entero64(vals[5]), "estado": str(vals[6]), "total": str(vals[7]),
			"motivoAnulacion": str(vals[8]), "creadaEn": ts(vals[11]), "items": items,
		}
		if vals[4] != nil {
			doc["clienteId"] = str(vals[4])
		}
		if vals[9] != nil {
			doc["anuladaPor"] = str(vals[9])
		}
		if vals[10] != nil {
			doc["anuladaEn"] = ts(vals[10])
		}
		if _, err := db.Ref("ventas", id).Set(ctx, doc); err != nil {
			log.Fatal(err)
		}
		n++
	}
	n += copiar(ctx, pool, db, "ventaPagos", `
		SELECT vp.id::text, vp.venta_id::text, v.carniceria_id::text, vp.medio, vp.monto::text, vp.usuario_id::text, vp.creado_en
		FROM venta_pagos vp JOIN ventas v ON v.id = vp.venta_id`,
		func(v []any) (string, map[string]any) {
			return str(v[0]), map[string]any{
				"ventaId": str(v[1]), "carniceriaId": str(v[2]), "medio": str(v[3]),
				"monto": str(v[4]), "usuarioId": str(v[5]), "creadoEn": ts(v[6]),
			}
		})
	return n
}

func itemsDeVenta(ctx context.Context, pool *pgxpool.Pool, ventaID string) []map[string]any {
	rows, err := pool.Query(ctx, `
		SELECT vi.producto_id::text, p.nombre, vi.cantidad::text, vi.precio_unitario::text, vi.costo_unitario::text, vi.subtotal::text
		FROM venta_items vi JOIN productos p ON p.id = vi.producto_id
		WHERE vi.venta_id = $1`, ventaID)
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()
	var out []map[string]any
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			log.Fatal(err)
		}
		out = append(out, map[string]any{
			"productoId": str(vals[0]), "nombre": str(vals[1]), "cantidad": str(vals[2]),
			"precioUnitario": str(vals[3]), "costoUnitario": str(vals[4]), "subtotal": str(vals[5]),
		})
	}
	return out
}

func migrarPreparaciones(ctx context.Context, pool *pgxpool.Pool, db *tienda.Cliente) int {
	rows, err := pool.Query(ctx, `
		SELECT id::text, carniceria_id::text, sucursal_id::text, usuario_id::text, producto_resultado_id::text,
		       peso_resultado::text, merma_kg::text, costo_sugerido::text, precio_venta_aplicado::text, creada_en
		FROM preparaciones`)
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()
	n := 0
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			log.Fatal(err)
		}
		id := str(vals[0])
		if _, err := db.Ref("preparaciones", id).Set(ctx, map[string]any{
			"carniceriaId": str(vals[1]), "sucursalId": str(vals[2]), "usuarioId": str(vals[3]),
			"productoResultadoId": str(vals[4]), "pesoResultado": str(vals[5]), "mermaKg": str(vals[6]),
			"costoSugerido": str(vals[7]), "precioVentaAplicado": str(vals[8]), "creadaEn": ts(vals[9]),
			"insumos":    lineasPrep(ctx, pool, `SELECT i.producto_id::text, p.nombre, p.unidad, i.peso::text, i.costo_unitario::text FROM preparacion_insumos i JOIN productos p ON p.id=i.producto_id WHERE i.preparacion_id=$1`, id, true),
			"resultados": lineasPrep(ctx, pool, `SELECT r.producto_id::text, p.nombre, p.unidad, r.peso::text, r.precio_venta::text FROM preparacion_resultados r JOIN productos p ON p.id=r.producto_id WHERE r.preparacion_id=$1`, id, false),
		}); err != nil {
			log.Fatal(err)
		}
		n++
	}
	return n
}

func lineasPrep(ctx context.Context, pool *pgxpool.Pool, q, id string, insumo bool) []map[string]any {
	rows, err := pool.Query(ctx, q, id)
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()
	var out []map[string]any
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			log.Fatal(err)
		}
		item := map[string]any{"productoId": str(vals[0]), "nombre": str(vals[1]), "unidad": str(vals[2]), "peso": str(vals[3])}
		if insumo {
			item["costoUnitario"] = str(vals[4])
		} else {
			item["precioVenta"] = str(vals[4])
		}
		out = append(out, item)
	}
	return out
}

func migrarConsecutivos(ctx context.Context, pool *pgxpool.Pool, db *tienda.Cliente) int {
	rows, err := pool.Query(ctx, `
		SELECT c.id::text,
		       COALESCE((SELECT ultimo FROM consecutivos x WHERE x.carniceria_id=c.id), 0),
		       COALESCE((SELECT MAX(numero) FROM productos p WHERE p.carniceria_id=c.id), 0),
		       COALESCE((SELECT MAX(numero) FROM proveedores p WHERE p.carniceria_id=c.id), 0)
		FROM carnicerias c`)
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()
	n := 0
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			log.Fatal(err)
		}
		if _, err := db.Ref("consecutivos", str(vals[0])).Set(ctx, map[string]any{
			"ultimo": entero64(vals[1]), "productoNumero": entero(vals[2]), "proveedorNumero": entero(vals[3]),
		}); err != nil {
			log.Fatal(err)
		}
		n++
	}
	return n
}

func copiar(ctx context.Context, pool *pgxpool.Pool, db *tienda.Cliente, col, q string, mapear func([]any) (string, map[string]any)) int {
	rows, err := pool.Query(ctx, q)
	if err != nil {
		log.Fatalf("%s: %v", col, err)
	}
	defer rows.Close()
	n := 0
	lote := db.FS.Batch()
	enLote := 0
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			log.Fatal(err)
		}
		id, doc := mapear(vals)
		lote.Set(db.Ref(col, id), doc)
		enLote++
		n++
		if enLote == 400 {
			if _, err := lote.Commit(ctx); err != nil {
				log.Fatal(err)
			}
			lote = db.FS.Batch()
			enLote = 0
		}
	}
	if err := rows.Err(); err != nil {
		log.Fatal(err)
	}
	if enLote > 0 {
		if _, err := lote.Commit(ctx); err != nil {
			log.Fatal(err)
		}
	}
	return n
}

func str(v any) string {
	if v == nil {
		return ""
	}
	switch t := v.(type) {
	case string:
		return t
	case []byte:
		return string(t)
	case decimal.Decimal:
		return t.String()
	default:
		return fmt.Sprint(t)
	}
}

func boolean(v any) bool {
	b, _ := v.(bool)
	return b
}

func entero(v any) int {
	return int(entero64(v))
}

func entero64(v any) int64 {
	switch t := v.(type) {
	case int64:
		return t
	case int32:
		return int64(t)
	case int:
		return int64(t)
	default:
		return 0
	}
}

func ts(v any) time.Time {
	t, _ := v.(time.Time)
	return t
}

func dia(v any) string {
	s := str(v)
	if len(s) >= 10 {
		return s[:10]
	}
	return s
}
