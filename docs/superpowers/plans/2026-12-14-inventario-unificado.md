# Inventario unificado Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una sola pantalla Inventario con modales (Nuevo producto con stock inicial + Ingresar por fila), sin menú Ingreso.

**Architecture:** Página orquesta; componentes en `inventario/componentes/componente-*`. Alta = `POST /api/productos` luego `POST /api/entradas` con `sucursalActiva`. Reposición = solo entrada. Modal proveedor reutiliza formulario de proveedores.

**Tech Stack:** Angular 19 standalone, ApiService, AuthService (`sucursalActiva`, `esDueno`).

**Spec:** `docs/superpowers/specs/2026-12-14-inventario-unificado-design.md`

## Global Constraints

- Sin formularios inline visibles en Inventario; solo botones/modales.
- Sin botón global “Ingresar stock”; reponer solo por fila.
- Nuevo producto incluye cantidad inicial + costo + proveedor opcional.
- Sucursal de entrada = `auth.sesion()?.sucursalActiva` (no selector de sucursal en el modal).
- Quitar nav Ingreso; `/panel/ingreso` → redirect a `inventario`.
- Estructura `inventario/componentes/componente-*`.
- Sin endpoint compuesto nuevo.
- Commits solo si el usuario lo pide en la sesión de ejecución.

---

## File map

| Path | Rol |
|------|-----|
| `frontend/src/app/inventario/models/producto.ts` | Tipos Producto / Existencia |
| `frontend/src/app/inventario/componentes/componente-lista/` | Tabla + Ingresar |
| `frontend/src/app/inventario/componentes/componente-formulario-ingreso/` | Modal reponer |
| `frontend/src/app/inventario/componentes/componente-formulario-producto/` | Modal nuevo producto + primer ingreso |
| `frontend/src/app/inventario/inventario.component.ts` | Orquestación delgada |
| `frontend/src/app/app.routes.ts` | Redirect ingreso |
| `frontend/src/app/panel/panel-shell.component.ts` | Quitar nav Ingreso |
| `frontend/src/app/tutorial/tutorial-pasos.ts` | Pasos apuntan a inventario |
| Delete / stop using | `ingreso.component.ts` como ruta |

---

### Task 1: Modelos + `componente-lista`

**Files:**
- Create: `frontend/src/app/inventario/models/producto.ts`
- Create: `frontend/src/app/inventario/componentes/componente-lista/listado-existencias.component.ts`

**Interfaces:**
- Produces:

```ts
export interface Existencia {
  productoId: string;
  nombre: string;
  categoria: string;
  unidad: string;
  precioVenta: string | number;
  cantidad: string | number;
  costoPromedio?: string | number;
}
```

- Lista: `existencias = input<Existencia[]>()`, `esDueno = input(false)`, `ingresar = output<Existencia>()`.

- [ ] **Step 1:** Crear `producto.ts` con `Existencia` (y `Producto` mínimo `{ id, nombre, ... }` si hace falta tipar POSTs).

- [ ] **Step 2:** Extraer la tabla actual de `inventario.component.ts` a `listado-existencias.component.ts` (selector `app-listado-existencias`). Columnas iguales; si `esDueno()`, columna Costo + botón/link **Ingresar** que hace `ingresar.emit(e)`.

- [ ] **Step 3:** Aún no cablear en la página (o cablear solo la tabla temporalmente). `ng build` debe pasar si se importa.

---

### Task 2: `componente-formulario-ingreso` (reponer)

**Files:**
- Create: `frontend/src/app/inventario/componentes/componente-formulario-ingreso/formulario-ingreso.component.ts`

**Interfaces:**
- Consumes: `Existencia` (producto fijo), `Proveedor`, `AuthService.sucursalActiva`
- Inputs: `producto = input.required<Existencia>()`, `abierto` o el padre solo monta el modal con `@if`
- Outputs: `guardado = output<void>()`, `cerrar = output<void>()`
- Nested: `app-formulario-proveedor` en sub-modal o sección toggle; al crear, recargar proveedores y set `proveedorId`

- [ ] **Step 1:** UI modal: título “Ingresar stock”, nombre del producto, cantidad, costo unitario, select proveedor (Sin proveedor + lista), botón Nuevo proveedor → modal/overlay con `FormularioProveedorComponent`, nota opcional, Guardar / Cancelar.

- [ ] **Step 2:** `guardar()`:

```ts
const sucursalId = this.auth.sesion()?.sucursalActiva;
if (!sucursalId) { this.error.set('Seleccione una sucursal activa'); return; }
const body: Record<string, unknown> = {
  sucursalId,
  productoId: this.producto().productoId,
  cantidad: String(this.cantidad),
  costoUnitario: String(this.costoUnitario),
  nota: this.nota,
};
if (this.proveedorId) body['proveedorId'] = this.proveedorId;
this.api.post('/api/entradas', body).subscribe({ next: () => this.guardado.emit(), error: ... });
```

- [ ] **Step 3:** Cargar `GET /api/proveedores?activos=1` al init.

---

### Task 3: `componente-formulario-producto` (nuevo + primer ingreso)

**Files:**
- Create: `frontend/src/app/inventario/componentes/componente-formulario-producto/formulario-producto.component.ts`

**Interfaces:**
- Outputs: `guardado = output<void>()`, `cerrar = output<void>()`
- Campos ficha: nombre, categoria, unidad, precioVenta
- Campos ingreso: cantidad, costoUnitario, proveedorId
- Nested modal proveedor igual que Task 2

- [ ] **Step 1:** Template modal con todos los campos + Nuevo proveedor.

- [ ] **Step 2:** Guardar en secuencia:

```ts
this.api.post<{ id: string }>('/api/productos', {
  nombre, categoria, unidad, precioVenta: String(precioVenta),
}).subscribe({
  next: (prod) => {
    const sucursalId = this.auth.sesion()?.sucursalActiva;
    if (!sucursalId) {
      this.error.set('Producto creado, pero falta sucursal activa para el stock');
      this.guardado.emit(); // refrescar lista de productos/existencias
      return;
    }
    const body: Record<string, unknown> = {
      sucursalId,
      productoId: prod.id,
      cantidad: String(cantidad),
      costoUnitario: String(costoUnitario),
    };
    if (proveedorId) body['proveedorId'] = proveedorId;
    this.api.post('/api/entradas', body).subscribe({
      next: () => this.guardado.emit(),
      error: (e) => this.error.set(
        e.error?.error ?? 'Producto creado; no se pudo registrar el stock. Use Ingresar en la fila.'
      ),
    });
  },
  error: (e) => this.error.set(e.error?.error ?? 'No se pudo crear el producto'),
});
```

- [ ] **Step 3:** Validar cantidad > 0 y costo ≥ 0 en cliente antes de llamar.

---

### Task 4: Orquestar `inventario.component.ts`

**Files:**
- Modify: `frontend/src/app/inventario/inventario.component.ts`

**Interfaces:**
- Importa lista + dos formularios + auth
- Signals: `existencias`, `modalProducto`, `productoIngreso` (Existencia | null)
- Template: header + `@if (esDueno) btn Nuevo producto` + `app-listado-existencias` + `@if modal` forms

- [ ] **Step 1:** Quitar grid inline de producto y proveedor.

- [ ] **Step 2:** Cablear:

```html
<header class="inv__intro">
  <div>...</div>
  @if (auth.esDueno()) {
    <button class="btn primario" data-tour="btn-nuevo-producto" (click)="modalProducto.set(true)">Nuevo producto</button>
  }
</header>
<app-listado-existencias
  [existencias]="existencias()"
  [esDueno]="auth.esDueno()"
  (ingresar)="abrirIngreso($event)"
/>
@if (modalProducto()) { <app-formulario-producto (guardado)="onGuardado()" (cerrar)="modalProducto.set(false)" /> }
@if (productoIngreso(); as p) { <app-formulario-ingreso [producto]="p" (guardado)="onGuardado()" (cerrar)="productoIngreso.set(null)" /> }
```

- [ ] **Step 3:** `onGuardado()` cierra modales, `cargar()` existencias, `tutorial.registrarAccion` si aplica (`prod-guardar` / `ingreso-guardado`).

- [ ] **Step 4:** `ng build --configuration=development` OK.

---

### Task 5: Rutas, nav, tutorial, retirar página Ingreso

**Files:**
- Modify: `frontend/src/app/app.routes.ts`
- Modify: `frontend/src/app/panel/panel-shell.component.ts`
- Modify: `frontend/src/app/tutorial/tutorial-pasos.ts`
- Delete: `frontend/src/app/inventario/ingreso.component.ts` (tras actualizar referencias)

- [ ] **Step 1:** Ruta ingreso:

```ts
{ path: 'ingreso', pathMatch: 'full', redirectTo: 'inventario' },
```

Quitar `duenoGuard` + `loadComponent` de ingreso.

- [ ] **Step 2:** Quitar `<a ... nav-ingreso>Ingreso</a>` del panel-shell.

- [ ] **Step 3:** Actualizar tutorial: pasos que iban a `/panel/ingreso` / `form-ingreso` / `nav-ingreso` → Inventario (`btn-nuevo-producto`, `form` data-tour del modal producto o ingreso). Mantener acciones `ingreso-guardado` si el modal las dispara.

- [ ] **Step 4:** Buscar imports de `IngresoComponent` / `ingreso.component` y eliminar archivo.

- [ ] **Step 5:** `ng build` + verificación manual:
  - Sin forms a la vista
  - Nuevo producto → stock en tabla
  - Ingresar en fila → sube stock
  - Nuevo proveedor desde modal
  - `/panel/ingreso` → Inventario
  - Cajero sin botones de escritura

---

## Self-review (plan vs spec)

| Spec | Task |
|------|------|
| Sin forms visibles + Nuevo producto | 4 |
| Modal producto con stock/costo/proveedor | 3 |
| Modal proveedor anidado | 2, 3 |
| Ingresar por fila | 1, 2, 4 |
| Quitar nav + redirect ingreso | 5 |
| Sucursal activa | 2, 3 |
| Carpetas componente-* | 1–3 |
| Tutorial/ingreso page cleanup | 5 |

Sin placeholders pendientes.
