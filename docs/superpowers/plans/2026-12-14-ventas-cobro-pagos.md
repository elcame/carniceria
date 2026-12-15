# Ventas cobro con medios y deuda abierta — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pantalla Ventas al formato del panel (listado + modal) con cobro inmediato multi-medio (`efectivo`/`nequi`/`transferencia`), deuda abierta con cliente, sin denormalizar pagado/saldo.

**Architecture:** UI orquesta `POST /api/ventas` (ítems + `clienteId` + `conSaldo`) y luego `POST /api/ventas/{id}/pagos`. Pagado/saldo se calculan con `SUM(venta_pagos)`. Front molecular bajo `ventas/componentes/`.

**Tech Stack:** Go/Chi/pgx, Angular 19 standalone, ApiService, FormsModule, signals.

**Spec:** `docs/superpowers/specs/2026-12-14-ventas-cobro-pagos-design.md`

## Global Constraints

- Sin formularios inline en la página; cobro solo en modal **Nueva venta**.
- Tras cobro OK: cerrar modal, limpiar, refrescar listado.
- Medios: solo `efectivo` | `nequi` | `transferencia`.
- Suma de pagos ≤ saldo actual; montos > 0.
- `conSaldo: true` exige `clienteId` en create; si pagado proyectado < total → `conSaldo`.
- No columnas `pagado`/`saldo` en `ventas`; calcular siempre.
- Sin Caja/Billetera ni UI de abonos posteriores (módulos 2–3).
- Estructura `ventas/componentes/componente-*` + `models/`.
- Preservar `data-tour`: `pagina-ventas`, `form-venta`, `venta-producto`, `btn-cobrar`.
- Commits solo si el usuario lo pide en la sesión de ejecución.

---

## File map

| Path | Rol |
|------|-----|
| `migrations/008_venta_pagos.sql` | Tabla `venta_pagos` |
| `internal/ventas/pagos.go` | Validación medios + registrar pagos + helpers saldo |
| `internal/ventas/pagos_test.go` | Tests unitarios de tope/medios |
| `internal/ventas/handler.go` | `conSaldo` en create; listar/obtener con pagado/saldo; montar ruta pagos |
| `frontend/src/app/ventas/models/venta.ts` | Tipos |
| `frontend/.../componente-lista/` | Tabla Hoy |
| `frontend/.../componente-linea/` | Agregar/quitar líneas |
| `frontend/.../componente-pagos/` | Filas medio+monto |
| `frontend/.../componente-formulario-venta/` | Modal cobro + cliente nuevo |
| `frontend/src/app/ventas/ventas.component.ts` | Orquestación delgada |

---

### Task 1: Migración `venta_pagos`

**Files:**
- Create: `migrations/008_venta_pagos.sql`

**Interfaces:**
- Produces: tabla usada por Task 2–3

- [ ] **Step 1: Crear migración**

```sql
CREATE TABLE venta_pagos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venta_id UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
    medio TEXT NOT NULL CHECK (medio IN ('efectivo', 'nequi', 'transferencia')),
    monto NUMERIC(14, 2) NOT NULL CHECK (monto > 0),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_venta_pagos_venta ON venta_pagos(venta_id);
```

- [ ] **Step 2: Aplicar migración** con el mecanismo que ya use el proyecto (mismo flujo que `007_auditoria.sql`). Verificar que la tabla existe.

- [ ] **Step 3: Commit solo si el usuario lo pide**

---

### Task 2: Helpers de pagos + tests

**Files:**
- Create: `internal/ventas/pagos.go`
- Create: `internal/ventas/pagos_test.go`

**Interfaces:**
- Produces:

```go
type PagoReq struct {
	Medio string          `json:"medio"`
	Monto decimal.Decimal `json:"monto"`
}

func medioValido(m string) bool
func sumarMontos(pagos []PagoReq) (decimal.Decimal, error) // error si monto <= 0 o medio inválido
func excedeSaldo(suma, saldo decimal.Decimal) bool         // true si suma > saldo
```

- [ ] **Step 1: Escribir tests que fallen**

```go
package ventas

import (
	"testing"

	"github.com/shopspring/decimal"
)

func TestMedioValido(t *testing.T) {
	for _, m := range []string{"efectivo", "nequi", "transferencia"} {
		if !medioValido(m) {
			t.Fatalf("%s debería ser válido", m)
		}
	}
	if medioValido("tarjeta") {
		t.Fatal("tarjeta no es válido")
	}
}

func TestSumarMontosRechazaInvalido(t *testing.T) {
	_, err := sumarMontos([]PagoReq{{Medio: "efectivo", Monto: decimal.Zero}})
	if err == nil {
		t.Fatal("esperado error monto <= 0")
	}
	_, err = sumarMontos([]PagoReq{{Medio: "x", Monto: decimal.NewFromInt(1)}})
	if err == nil {
		t.Fatal("esperado error medio")
	}
}

func TestExcedeSaldo(t *testing.T) {
	saldo := decimal.NewFromInt(10000)
	if excedeSaldo(decimal.NewFromInt(10000), saldo) {
		t.Fatal("igual al saldo no excede")
	}
	if !excedeSaldo(decimal.NewFromInt(10001), saldo) {
		t.Fatal("debe exceder")
	}
}
```

- [ ] **Step 2: Correr tests — deben fallar**

```bash
go test ./internal/ventas/ -count=1
```

Expected: FAIL (undefined)

- [ ] **Step 3: Implementar helpers en `pagos.go`**

```go
package ventas

import (
	"fmt"

	"github.com/shopspring/decimal"
)

type PagoReq struct {
	Medio string          `json:"medio"`
	Monto decimal.Decimal `json:"monto"`
}

func medioValido(m string) bool {
	return m == "efectivo" || m == "nequi" || m == "transferencia"
}

func sumarMontos(pagos []PagoReq) (decimal.Decimal, error) {
	suma := decimal.Zero
	for _, p := range pagos {
		if !medioValido(p.Medio) {
			return decimal.Zero, fmt.Errorf("medio inválido")
		}
		if p.Monto.LessThanOrEqual(decimal.Zero) {
			return decimal.Zero, fmt.Errorf("monto debe ser mayor a 0")
		}
		suma = suma.Add(p.Monto)
	}
	return suma, nil
}

func excedeSaldo(suma, saldo decimal.Decimal) bool {
	return suma.GreaterThan(saldo)
}
```

- [ ] **Step 4: Correr tests — deben pasar**

```bash
go test ./internal/ventas/ -count=1
```

Expected: PASS

---

### Task 3: API — create con `conSaldo` + listar/obtener con pagado/saldo + `POST .../pagos`

**Files:**
- Modify: `internal/ventas/handler.go`
- Modify: `internal/ventas/pagos.go` (handler `registrarPagos` + `pagadoDeVenta`)

**Interfaces:**
- Consumes: helpers Task 2; tabla Task 1
- Produces:

```go
// CrearReq ampliado
type CrearReq struct {
	ClienteID *uuid.UUID `json:"clienteId"`
	ConSaldo  bool       `json:"conSaldo"`
	Items     []ItemReq  `json:"items"`
}

// VentaVista ampliada
Pagado     decimal.Decimal `json:"pagado"`
Saldo      decimal.Decimal `json:"saldo"`
ClienteNom string          `json:"clienteNombre,omitempty"`
Pagos      []PagoVista     `json:"pagos,omitempty"` // en detalle

// POST /api/ventas/{id}/pagos
type RegistrarPagosReq struct {
	Pagos []PagoReq `json:"pagos"`
}
```

- [ ] **Step 1: Ampliar `CrearReq` y validar `conSaldo`**

Al inicio de `crear`, después de decode:

```go
if req.ConSaldo {
	if req.ClienteID == nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "cliente requerido cuando queda saldo")
		return
	}
}
```

Si `ClienteID != nil`, verificar que el cliente existe y es de `s.CarniceriaID` (SELECT 1 FROM clientes …); si no → 400.

No cambiar la lógica de stock/ítems salvo incluir esas validaciones antes del tx de venta.

- [ ] **Step 2: Helper para sumar pagos de una venta**

En `pagos.go`:

```go
func (h *Handler) pagadoDeVenta(ctx context.Context, ventaID uuid.UUID) (decimal.Decimal, error) {
	var p decimal.Decimal
	err := h.db.QueryRow(ctx, `
		SELECT COALESCE(SUM(monto), 0) FROM venta_pagos WHERE venta_id=$1`, ventaID).Scan(&p)
	return p, err
}
```

(Usar `tx.QueryRow` overload si se llama dentro de transacción — preferir pasar `pgx.Tx` o interfaz mínima `Querier` si ya hay patrón; si no, dos funciones o `pgxpool.Pool` solo fuera de tx.)

Dentro de `registrarPagos`, calcular saldo con el mismo `SELECT COALESCE(SUM...)` bajo `FOR UPDATE` de la fila `ventas`.

- [ ] **Step 3: `listar` / `obtener` / `cargar`**

En el SELECT de listar, hacer LEFT JOIN clientes para nombre y subquery o join agregado:

```sql
SELECT v.id, v.sucursal_id, v.cliente_id, v.consecutivo, v.estado, v.total,
       v.motivo_anulacion, v.creada_en::text,
       COALESCE((SELECT SUM(monto) FROM venta_pagos vp WHERE vp.venta_id = v.id), 0) AS pagado,
       COALESCE(c.nombre, '') AS cliente_nombre
FROM ventas v
LEFT JOIN clientes c ON c.id = v.cliente_id
WHERE v.carniceria_id=$1 AND v.sucursal_id=$2 AND v.creada_en::date=$3::date
ORDER BY v.creada_en DESC
```

En Go: `saldo = total.Sub(pagado)`. Incluir en JSON.

En `obtener`/`cargar`: igual + cargar slice de pagos:

```sql
SELECT id, medio, monto, creado_en::text FROM venta_pagos WHERE venta_id=$1 ORDER BY creado_en
```

- [ ] **Step 4: Montar y implementar `registrarPagos`**

```go
r.Post("/api/ventas/{id}/pagos", h.registrarPagos)
```

Lógica (transacción):

1. Parse id; decode `{ pagos: []PagoReq }`; si len==0 → 400.
2. `sumarMontos`; si error → 400 con mensaje.
3. Lock venta: `SELECT estado, total, cliente_id, sucursal_id FROM ventas WHERE id=$1 AND carniceria_id=$2 FOR UPDATE`.
4. Si no existe → 404; si `anulada` → 400; si `sucursal_id != s.SucursalActiva` → 400 (misma sucursal activa).
5. `pagadoActual` = SUM pagos; `saldo = total - pagadoActual`.
6. Si `excedeSaldo(sumaNueva, saldo)` → 400 `"el pago supera el saldo"`.
7. Insertar cada pago con `usuario_id = s.UsuarioID`.
8. `pagadoFinal = pagadoActual + sumaNueva`; `saldoFinal = total - pagadoFinal`.
9. Si `saldoFinal > 0` && `cliente_id IS NULL` → 400 `"cliente requerido cuando queda saldo"` (rollback).
10. Auditoría `crear` entidad venta (o constante nueva si existe patrón; si no, reutilizar `EntidadVenta` con resumen de pagos).
11. Commit; responder 201 con `{ pagado, saldo, pagos }`.

- [ ] **Step 5: Compilar y test**

```bash
go test ./internal/ventas/ -count=1
go build -o NUL ./cmd/carniceria
```

Expected: exit 0.

- [ ] **Step 6: Commit solo si el usuario lo pide**

---

### Task 4: Modelos front + listado Hoy

**Files:**
- Create: `frontend/src/app/ventas/models/venta.ts`
- Create: `frontend/src/app/ventas/componentes/componente-lista/listado-ventas.component.ts`

**Interfaces:**
- Produces:

```ts
export type MedioPago = 'efectivo' | 'nequi' | 'transferencia';

export interface LineaTicket {
  productoId: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

export interface PagoDraft {
  medio: MedioPago;
  monto: number;
}

export interface Venta {
  id: string;
  consecutivo: number;
  total: string | number;
  pagado: string | number;
  saldo: string | number;
  estado: string;
  clienteId?: string;
  clienteNombre?: string;
  creadaEn: string;
}
```

- Listado inputs: `ventas: Venta[]`
- Outputs: `anular: string` (id), `reimprimir: string` (id)

- [ ] **Step 1: Crear `models/venta.ts`** con las interfaces de arriba.

- [ ] **Step 2: Crear listado**

Tabla columnas: `#`, Cliente, Total, Pagado, Saldo, Estado, acciones (Anular si vigente, Reimprimir). Estilo alineado a listados de inventario/proveedores (fondo paper, sin cards decorativas). Usar `DecimalPipe` para montos.

```ts
selector: 'app-listado-ventas'
```

- [ ] **Step 3: Verificar que el componente compila** (se cablea en Task 7).

---

### Task 5: `componente-linea` + `componente-pagos`

**Files:**
- Create: `frontend/src/app/ventas/componentes/componente-linea/lineas-venta.component.ts`
- Create: `frontend/src/app/ventas/componentes/componente-pagos/pagos-venta.component.ts`

**Interfaces:**
- Lineas:
  - Inputs: `productos` (existencias con `productoId`, `nombre`, `unidad`, `cantidad`, `precioVenta`), `lineas: LineaTicket[]`
  - Outputs: `lineasChange: LineaTicket[]` (o agregar/quitar events)
  - UI: select producto (`data-testid="venta-producto"`), cantidad, precio; botón agregar; lista con quitar
- Pagos:
  - Inputs: `pagos: PagoDraft[]`, `total: number`
  - Outputs: `pagosChange: PagoDraft[]`
  - Computed live: `pagado`, `saldo = total - pagado`
  - No permitir agregar fila si la suma ya iguala total; al editar montos, si suma > total mostrar error inline y no emitir valores inválidos al padre (o emitir y que el padre bloquee cobrar)

- [ ] **Step 1: Implementar lineas** — al elegir producto, precargar `precioUnitario` desde `precioVenta` del producto; cantidad default 1.

- [ ] **Step 2: Implementar pagos** — filas medio (select) + monto; botón “Agregar pago”; quitar fila. Resumen: Total / Pagado / Saldo.

- [ ] **Step 3: Validación local** — `sumaMontos > total` → mensaje “El pago no puede superar el total”.

---

### Task 6: Modal `componente-formulario-venta`

**Files:**
- Create: `frontend/src/app/ventas/componentes/componente-formulario-venta/formulario-venta.component.ts`

**Interfaces:**
- Inputs: `productos` (existencias)
- Outputs: `cerrado`, `cobrado` (void — padre refresca)
- Usa: `app-lineas-venta`, `app-pagos-venta`, ApiService

- [ ] **Step 1: Shell del modal** (mismo patrón que `formulario-precio`: `modal-fondo`, cabecera, cerrar). `data-testid="form-venta"`.

- [ ] **Step 2: Cliente**

- Select/buscador: `GET /api/clientes?q=`
- Botón **Nuevo cliente**: campos nombre (req), teléfono, documento → `POST /api/clientes` → seleccionar el creado.
- Si `saldoProyectado > 0` y no hay cliente → bloquear cobrar con mensaje.

- [ ] **Step 3: Cobrar**

Botón `data-testid="btn-cobrar"` **Cobrar e imprimir**:

```ts
const total = lineas.reduce(...);
const pagado = pagos.reduce(...);
const conSaldo = pagado < total;
if (conSaldo && !clienteId) { error = '...'; return; }
if (pagado > total) { error = '...'; return; }

this.api.post<Venta>('/api/ventas', {
  items: lineas.map(l => ({
    productoId: l.productoId,
    cantidad: String(l.cantidad),
    precioUnitario: String(l.precioUnitario),
  })),
  clienteId: clienteId || null,
  conSaldo,
}).subscribe({
  next: (v) => {
    const finish = () => {
      this.api.post(`/api/impresion/imprimir/${v.id}`, {}).subscribe({
        error: () => { /* mensaje suave: venta ok, revise impresora */ },
      });
      this.cobrado.emit();
    };
    if (!pagos.length) {
      finish();
      return;
    }
    this.api.post(`/api/ventas/${v.id}/pagos`, {
      pagos: pagos.map(p => ({ medio: p.medio, monto: String(p.monto) })),
    }).subscribe({
      next: () => finish(),
      error: (e) => {
        this.error.set(e.error?.error ?? 'Venta creada; no se registraron los pagos');
        this.cobrado.emit(); // refresca listado aunque falle pagos
      },
    });
  },
  error: (e) => this.error.set(e.error?.error ?? 'No se pudo cobrar'),
});
```

Disabled si no hay líneas o si hay error de tope de pagos.

- [ ] **Step 4: Ancho del modal** — `min(40rem, calc(100vw - 1.5rem))` aprox.; scroll interno si hace falta. No cards decorativas dentro del hero del modal.

---

### Task 7: Orquestador `ventas.component.ts`

**Files:**
- Modify: `frontend/src/app/ventas/ventas.component.ts` (reemplazar template monolítico)

**Interfaces:**
- Consumes: listado, formulario-venta, ApiService

- [ ] **Step 1: Template delgado**

```html
<section class="page" data-testid="pagina-ventas">
  <header class="ven__intro">
    <div>
      <h1>Ventas del día</h1>
      <p>Cobro por kilo o unidad, con medios de pago y saldo a cliente.</p>
    </div>
    <button type="button" class="btn primario" data-testid="btn-nueva-venta" (click)="modal.set(true)">
      Nueva venta
    </button>
  </header>

  @if (error()) {
    <p class="aviso-error" role="alert">{{ error() }}</p>
  }
  @if (mensaje()) {
    <p class="ok">{{ mensaje() }}</p>
  }

  <app-listado-ventas
    [ventas]="ventas()"
    (anular)="anular($event)"
    (reimprimir)="reimprimir($event)"
  />

  @if (modal()) {
    <app-formulario-venta
      [productos]="productos()"
      (cerrado)="modal.set(false)"
      (cobrado)="onCobrado()"
    />
  }
</section>
```

- [ ] **Step 2: Lógica**

- `cargar()`: `GET /api/existencias` + `GET /api/ventas`
- `onCobrado()`: `modal.set(false)`; `cargar()`; mensaje éxito opcional
- `anular` / `reimprimir`: misma lógica que hoy (`prompt` motivo; endpoints actuales)

- [ ] **Step 3: Estilos intro** — copiar patrón `.inv__intro` / `.aud__intro` (flex, título Fraunces vía global, subtítulo `--muted`).

- [ ] **Step 4: Build front**

```bash
cd frontend
npx ng build --configuration=development
```

Expected: exit 0.

---

### Task 8: Verificación manual

- [ ] **Step 1:** Abrir `/panel/ventas` — solo listado + Nueva venta (sin form inline).

- [ ] **Step 2:** Cobro total efectivo sin cliente → OK; pagado = total, saldo = 0.

- [ ] **Step 3:** Mixto nequi + efectivo cubriendo total → OK.

- [ ] **Step 4:** Pago parcial → exige cliente (crear desde modal); listado muestra saldo.

- [ ] **Step 5:** Intentar monto > total → bloqueado en UI; si se fuerza API → 400.

- [ ] **Step 6:** Anular y reimprimir siguen OK.

- [ ] **Step 7:** Commit solo si el usuario lo pide.

---

## Spec coverage (self-review)

| Requisito spec | Task |
|----------------|------|
| UI listado + modal Nueva venta | 4, 6, 7 |
| Medios efectivo/nequi/transferencia | 1, 2, 5, 6 |
| Venta→pagos→imprimir mismo clic | 6 |
| conSaldo + cliente | 3, 6 |
| Sin denormalizar pagado/saldo | 1, 3 |
| Tope de pagos | 2, 3, 5 |
| Estructura molecular | 4–7 |
| Fuera de alcance caja/abonos | no hay tasks |
| data-testid | 6, 7 |

## Placeholder scan

Sin TBD / “implement later” / “similar to Task N” sin código.
