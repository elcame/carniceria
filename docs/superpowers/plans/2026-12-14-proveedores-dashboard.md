# Proveedores dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En Proveedores, mostrar 4 cartas de resumen del mes (elegible, actual por defecto) y un historial de compras expandible por proveedor, con datos desde inventario (`entradas`).

**Architecture:** API nueva/ampliada en `internal/inventario` (`GET /api/entradas/resumen`, filtros en `GET /api/entradas`). Frontend molecular por página: `proveedores/componentes/componente-*`; tipos de entradas en `inventario/models`. La página solo orquesta.

**Tech Stack:** Go (chi, pgx, shopspring/decimal), Angular 19 standalone, PostgreSQL.

**Spec:** `docs/superpowers/specs/2026-12-14-proveedores-dashboard-design.md`

## Global Constraints

- Query/JSON usan **`año`** (con ñ), nunca `anio`.
- Sin migraciones SQL nuevas.
- Componentes en `pagina/componentes/componente-*`.
- Llamados de compras tipados desde inventario; proveedores no redefine el dominio entradas.
- Commits solo si el usuario lo pide en la sesión de ejecución (no asumir auto-commit).

---

## File map

| Path | Responsabilidad |
|------|-----------------|
| `internal/inventario/periodo.go` | Parsear `año`/`mes` → rango fechas |
| `internal/inventario/periodo_test.go` | Tests del parseo |
| `internal/inventario/resumen.go` | Handler + queries de resumen |
| `internal/inventario/handler.go` | Structs Entrada ampliados; `listarEntradas` con filtros; montar ruta resumen |
| `frontend/src/app/inventario/models/entrada.ts` | Tipos `Entrada`, `ResumenEntradas` |
| `frontend/src/app/proveedores/models/proveedor.ts` | Interface `Proveedor` |
| `frontend/src/app/proveedores/componentes/componente-formulario/` | Formulario movido |
| `frontend/src/app/proveedores/componentes/componente-selector-periodo/` | Mes + año |
| `frontend/src/app/proveedores/componentes/componente-cartas-resumen/` | 4 cartas (presentación) |
| `frontend/src/app/proveedores/componentes/componente-lista/` | Tabla + expand |
| `frontend/src/app/proveedores/componentes/componente-historial-compras/` | Historial HTTP |
| `frontend/src/app/proveedores/proveedores.component.ts` | Orquestación delgada |
| Borrar/dejar de usar | `proveedores/formulario-proveedor.component.ts` tras mover |

---

### Task 1: Parseo de periodo (`año` / `mes`)

**Files:**
- Create: `internal/inventario/periodo.go`
- Create: `internal/inventario/periodo_test.go`

**Interfaces:**
- Produces: `func RangoMes(año, mes int) (desde, hastaExclusivo time.Time, err error)`
- Produces: `func ParseAñoMes(q url.Values) (año, mes int, err error)` — lee keys `"año"` y `"mes"`; si faltan ambos, usa mes calendario actual en `time.Local`; si falta uno solo, error.

- [ ] **Step 1: Escribir test fallido**

```go
package inventario

import (
	"net/url"
	"testing"
	"time"
)

func TestRangoMes(t *testing.T) {
	desde, hasta, err := RangoMes(2026, 12)
	if err != nil {
		t.Fatal(err)
	}
	if !desde.Equal(time.Date(2026, 12, 1, 0, 0, 0, 0, time.Local)) {
		t.Fatalf("desde=%v", desde)
	}
	if !hasta.Equal(time.Date(2027, 1, 1, 0, 0, 0, 0, time.Local)) {
		t.Fatalf("hasta=%v", hasta)
	}
}

func TestParseAñoMesKeys(t *testing.T) {
	q := url.Values{}
	q.Set("año", "2026")
	q.Set("mes", "3")
	año, mes, err := ParseAñoMes(q)
	if err != nil || año != 2026 || mes != 3 {
		t.Fatalf("got %d %d %v", año, mes, err)
	}
}
```

- [ ] **Step 2: Correr test — debe fallar**

Run: `go test ./internal/inventario/ -run TestRangoMes -count=1`  
Expected: FAIL (función indefinida)

- [ ] **Step 3: Implementar**

```go
package inventario

import (
	"fmt"
	"net/url"
	"strconv"
	"time"
)

func RangoMes(año, mes int) (desde, hastaExclusivo time.Time, err error) {
	if año < 2000 || año > 2100 {
		return time.Time{}, time.Time{}, fmt.Errorf("año inválido")
	}
	if mes < 1 || mes > 12 {
		return time.Time{}, time.Time{}, fmt.Errorf("mes inválido")
	}
	desde = time.Date(año, time.Month(mes), 1, 0, 0, 0, 0, time.Local)
	hastaExclusivo = desde.AddDate(0, 1, 0)
	return desde, hastaExclusivo, nil
}

func ParseAñoMes(q url.Values) (año, mes int, err error) {
	sa, sm := q.Get("año"), q.Get("mes")
	if sa == "" && sm == "" {
		n := time.Now()
		return n.Year(), int(n.Month()), nil
	}
	if sa == "" || sm == "" {
		return 0, 0, fmt.Errorf("año y mes requeridos juntos")
	}
	año, err = strconv.Atoi(sa)
	if err != nil {
		return 0, 0, fmt.Errorf("año inválido")
	}
	mes, err = strconv.Atoi(sm)
	if err != nil {
		return 0, 0, fmt.Errorf("mes inválido")
	}
	_, _, err = RangoMes(año, mes)
	return año, mes, err
}
```

- [ ] **Step 4: Correr tests — PASS**

Run: `go test ./internal/inventario/ -count=1`  
Expected: PASS

---

### Task 2: Ampliar `Entrada` y `listarEntradas` con filtros

**Files:**
- Modify: `internal/inventario/handler.go` (struct `Entrada`, `listarEntradas`, `Montar` si hace falta)

**Interfaces:**
- Consumes: `ParseAñoMes`, `RangoMes`
- Produces: `Entrada` con `ProductoNombre string \`json:"productoNombre"\`` y `Monto decimal.Decimal \`json:"monto"\``
- Query opcionales: `proveedorId`, `año`, `mes`. Si hay `año`/`mes`, filtrar `e.creada_en >= desde AND e.creada_en < hasta`. Si hay `proveedorId`, `e.proveedor_id = $id`. Sin periodo: mantener `LIMIT 100` actual. Con periodo: sin límite duro o límite alto (p. ej. 500).

- [ ] **Step 1: Extender struct**

```go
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
```

- [ ] **Step 2: Reescribir `listarEntradas`**

SQL base (ajustar args dinámicos):

```sql
SELECT e.id, e.sucursal_id, e.producto_id, COALESCE(pr.nombre, ''),
       e.proveedor_id, COALESCE(pv.nombre, ''),
       e.cantidad, e.costo_unitario, e.nota, e.creada_en::text
FROM entradas e
JOIN productos pr ON pr.id = e.producto_id
LEFT JOIN proveedores pv ON pv.id = e.proveedor_id
WHERE e.carniceria_id=$1
  -- AND e.proveedor_id=$n si filtro
  -- AND e.creada_en >= $desde AND e.creada_en < $hasta si periodo
ORDER BY e.creada_en DESC
-- LIMIT 100 solo sin periodo
```

Tras el Scan, `e.Monto = e.Cantidad.Mul(e.CostoUnitario)`.

Validar `proveedorId` con `uuid.Parse`; si inválido → 400.

Si solo uno de `año`/`mes` → 400 vía `ParseAñoMes`.

- [ ] **Step 3: Compilar**

Run: `go build -o bin/carniceria.exe ./cmd/carniceria`  
Expected: exit 0

---

### Task 3: `GET /api/entradas/resumen`

**Files:**
- Create: `internal/inventario/resumen.go`
- Modify: `internal/inventario/handler.go` → `Montar` registrar **antes** de rutas conflictivas:

```go
r.With(plataforma.RequiereRol("dueno")).Get("/api/entradas/resumen", h.resumenEntradas)
r.With(plataforma.RequiereRol("dueno")).Get("/api/entradas", h.listarEntradas)
```

**Interfaces:**
- Produces JSON:

```go
type TopProducto struct {
	ProductoID     uuid.UUID       `json:"productoId"`
	ProductoNombre string          `json:"productoNombre"`
	Cantidad       decimal.Decimal `json:"cantidad"`
	Monto          decimal.Decimal `json:"monto"`
}
type TopProveedor struct {
	ProveedorID     uuid.UUID       `json:"proveedorId"`
	ProveedorNombre string          `json:"proveedorNombre"`
	Monto           decimal.Decimal `json:"monto"`
}
type ResumenEntradas struct {
	Año             int            `json:"año"`
	Mes             int            `json:"mes"`
	InversionTotal  decimal.Decimal `json:"inversionTotal"`
	TopCantidad     *TopProducto   `json:"topCantidad"`
	TopMonto        *TopProducto   `json:"topMonto"`
	TopProveedor    *TopProveedor  `json:"topProveedor"`
}
```

- [ ] **Step 1: Implementar `resumenEntradas`**

1. `ParseAñoMes` + `RangoMes`.
2. Inversión:  
   `SELECT COALESCE(SUM(cantidad * costo_unitario), 0) FROM entradas WHERE carniceria_id=$1 AND creada_en >= $2 AND creada_en < $3`
3. Top cantidad: agrupar por producto, `ORDER BY SUM(cantidad) DESC, producto nombre, id LIMIT 1`, también `SUM(cantidad*costo_unitario)`.
4. Top monto: igual ordenando por `SUM(cantidad*costo_unitario) DESC`.
5. Top proveedor: `WHERE proveedor_id IS NOT NULL`, `GROUP BY proveedor`, `ORDER BY SUM(cantidad*costo_unitario) DESC LIMIT 1`.
6. Si no hay filas en un top → dejar puntero `nil` (JSON `null`).

- [ ] **Step 2: Build + smoke manual**

Run:

```powershell
go build -o bin/carniceria.exe ./cmd/carniceria
# reiniciar bin/carniceria.exe
# con sesión dueño:
# GET /api/entradas/resumen?año=2026&mes=12
```

Expected: JSON con `año`, `mes`, `inversionTotal`, tops null o poblados.

---

### Task 4: Modelos FE inventario + proveedor

**Files:**
- Create: `frontend/src/app/inventario/models/entrada.ts`
- Create: `frontend/src/app/proveedores/models/proveedor.ts`

**Interfaces:**
- Produces tipos usados por todos los componentes siguientes.

- [ ] **Step 1: Crear `entrada.ts`**

```ts
export interface TopProductoEntrada {
  productoId: string;
  productoNombre: string;
  cantidad: string | number;
  monto: string | number;
}

export interface TopProveedorEntrada {
  proveedorId: string;
  proveedorNombre: string;
  monto: string | number;
}

export interface ResumenEntradas {
  año: number;
  mes: number;
  inversionTotal: string | number;
  topCantidad: TopProductoEntrada | null;
  topMonto: TopProductoEntrada | null;
  topProveedor: TopProveedorEntrada | null;
}

export interface Entrada {
  id: string;
  sucursalId: string;
  productoId: string;
  productoNombre: string;
  proveedorId?: string;
  proveedorNombre?: string;
  cantidad: string | number;
  costoUnitario: string | number;
  monto: string | number;
  nota: string;
  creadaEn: string;
}
```

- [ ] **Step 2: Crear `proveedor.ts`** (mover interface desde formulario)

```ts
export interface Proveedor {
  id: string;
  nombre: string;
  nit: string;
  telefono: string;
  contacto: string;
  notas: string;
  activo: boolean;
}
```

---

### Task 5: Mover formulario a `componentes/componente-formulario`

**Files:**
- Create: `frontend/src/app/proveedores/componentes/componente-formulario/formulario-proveedor.component.ts`
- Modify: imports en `proveedores.component.ts`
- Delete: `frontend/src/app/proveedores/formulario-proveedor.component.ts` (tras mover)

**Interfaces:**
- Consumes: `Proveedor` from `../../models/proveedor`
- Selector sigue `app-formulario-proveedor`

- [ ] **Step 1:** Copiar el componente actual a la nueva ruta; importar `Proveedor` desde models; quitar `export interface Proveedor` del archivo del formulario.
- [ ] **Step 2:** Actualizar import en `proveedores.component.ts`.
- [ ] **Step 3:** Borrar el archivo viejo.
- [ ] **Step 4:** `cd frontend && npx ng build --configuration=development` — Expected: OK

---

### Task 6: `componente-selector-periodo` + `componente-cartas-resumen`

**Files:**
- Create: `frontend/src/app/proveedores/componentes/componente-selector-periodo/selector-periodo.component.ts`
- Create: `frontend/src/app/proveedores/componentes/componente-cartas-resumen/cartas-resumen.component.ts`

**Interfaces:**
- Selector produces: `año = model<number>()` / `mes = model<number>()` o `input` + `output` `cambio` con `{ año, mes }`
- Cartas consumes: `resumen = input<ResumenEntradas | null>(null)` — sin HTTP

- [ ] **Step 1: Selector** — labels **Año** y **Mes**; meses en español; años: actual±2; emitir al cambiar.

- [ ] **Step 2: Cartas** — 4 bloques:
  1. Inversión total
  2. Más por cantidad (producto, cantidad, monto) o “Sin datos”
  3. Más por plata (igual)
  4. Proveedor top (nombre + monto)

Usar `CurrencyPipe` COP como en nómina. Estilo alineado a cards de sucursales/nómina (paper, borde suave), sin dashboard genérico sobrecargado.

---

### Task 7: `componente-lista` + `componente-historial-compras`

**Files:**
- Create: `frontend/src/app/proveedores/componentes/componente-lista/listado-proveedores.component.ts`
- Create: `frontend/src/app/proveedores/componentes/componente-historial-compras/historial-compras.component.ts`

**Interfaces:**
- Lista: `proveedores = input<Proveedor[]>()`; outputs `editar`, `desactivar`; `año`/`mes` inputs para pasar al historial; estado interno `expandidoId`.
- Historial: inputs `proveedorId`, `año`, `mes`; en `ngOnChanges`/effect llama  
  `GET /api/entradas?proveedorId=${id}&año=${año}&mes=${mes}`  
  Tipar con `Entrada[]`. Tabla: fecha, producto, cantidad, costo unitario, total. Vacío: “Sin compras en este mes”.

- [ ] **Step 1: Historial** — componente autocontenido con `ApiService`.
- [ ] **Step 2: Lista** — extraer tabla actual; columna/botón expandir; debajo de la fila `@if (expandido === p.id) { <app-historial-compras ... /> }`.

---

### Task 8: Orquestar `proveedores.component.ts`

**Files:**
- Modify: `frontend/src/app/proveedores/proveedores.component.ts`

**Interfaces:**
- Al init: `año`/`mes` = ahora; `cargarProveedores()`; `cargarResumen()`.
- Al cambiar periodo: `cargarResumen()` (el historial abierto se actualiza por inputs).
- Template delgado: intro + selector + cartas + lista + modales formulario.

- [ ] **Step 1: Wire**

```ts
cargarResumen() {
  const q = new URLSearchParams({
    año: String(this.año()),
    mes: String(this.mes()),
  });
  this.api.get<ResumenEntradas>(`/api/entradas/resumen?${q}`).subscribe({
    next: (r) => this.resumen.set(r),
    error: () => this.resumen.set(null),
  });
}
```

- [ ] **Step 2: `ng build` + reiniciar API si hace falta**
- [ ] **Step 3: Verificar en UI** (`http://localhost:4200/panel/proveedores`):
  - Mes actual por defecto
  - 4 cartas
  - Expandir fila → historial del mes
  - Cambiar mes → cartas cambian

---

## Self-review (plan vs spec)

| Spec | Task |
|------|------|
| Selector mes/año, actual default | 6, 8 |
| 4 cartas (inversión, qty, plata, proveedor) | 3, 6 |
| Expandible historial | 7 |
| API resumen + filtros entradas | 2, 3 |
| `año` no `anio` | 1–3, 8 |
| Carpetas `componentes/componente-*` | 5–7 |
| Tipos/llamados desde inventario | 4, 7, 8 |
| Sin migraciones | — |

Sin placeholders pendientes.
