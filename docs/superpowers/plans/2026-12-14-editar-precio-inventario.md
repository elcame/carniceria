# Editar precio inventario Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dueño y cajero pueden cambiar el precio de venta desde Inventario (modal Editar); el stock solo sigue por Ingresar.

**Architecture:** Abrir `PUT /api/productos/{id}` a cajero (el handler ya audita precio). Nuevo modal `componente-formulario-precio` orquestado desde `inventario.component.ts`; la lista emite `editar` con la `Existencia` de la fila.

**Tech Stack:** Go/Chi, Angular 19 standalone, ApiService.put, AuthService.

**Spec:** `docs/superpowers/specs/2026-12-14-editar-precio-inventario-design.md`

## Global Constraints

- Modal Editar = solo precio de venta (≥ 0). Sin stock, nombre, categoría, unidad ni activo.
- Stock solo vía Ingresar / entradas (sin cambios).
- Dueño y cajero pueden editar precio.
- Reutilizar `PUT /api/productos/{id}`; conservar nombre/categoría/unidad de la fila; `activo: true` (listado solo activos).
- Estructura `inventario/componentes/componente-*`.
- Commits solo si el usuario lo pide en la sesión de ejecución.

---

## File map

| Path | Rol |
|------|-----|
| `internal/inventario/handler.go` | `PUT /api/productos/{id}` → roles `dueno` y `cajero` |
| `frontend/.../componente-lista/listado-existencias.component.ts` | Botón Editar + `editar` output |
| `frontend/.../componente-formulario-precio/formulario-precio.component.ts` | Modal solo precio (nuevo) |
| `frontend/.../inventario.component.ts` | Abrir/cerrar modal; refrescar existencias |

---

### Task 1: API — cajero puede actualizar producto

**Files:**
- Modify: `internal/inventario/handler.go` (línea del `Put` en `Montar`)

**Interfaces:**
- Consumes: `plataforma.RequiereRol(roles ...string)` (variádico; ya admite varios roles)
- Produce: mismo contrato `PUT /api/productos/{id}` body `{ nombre, categoria, unidad, precioVenta, activo? }`

- [ ] **Step 1:** En `Montar`, cambiar:

```go
r.With(plataforma.RequiereRol("dueno")).Put("/api/productos/{id}", h.actualizarProducto)
```

por:

```go
r.With(plataforma.RequiereRol("dueno", "cajero")).Put("/api/productos/{id}", h.actualizarProducto)
```

No cambiar la lógica de `actualizarProducto` ni la auditoría.

- [ ] **Step 2:** Compilar el backend:

```bash
go build -o NUL ./cmd/carniceria
```

Expected: exit 0.

- [ ] **Step 3:** Verificación manual o con sesión cajero (si el API está arriba):

```bash
# Con cookie de cajero + CSRF: PUT precio; esperado 200
# Con cookie de cajero: GET /api/auditoria → sigue 403
```

Si no hay servidor en marcha, dejar la verificación E2E para la Task 3.

---

### Task 2: Lista — botón Editar

**Files:**
- Modify: `frontend/src/app/inventario/componentes/componente-lista/listado-existencias.component.ts`

**Interfaces:**
- Produce: `editar = output<Existencia>()` (además del `ingresar` existente)

- [ ] **Step 1:** Añadir el output:

```ts
readonly editar = output<Existencia>();
```

- [ ] **Step 2:** En la celda de acciones (junto a Ingresar), añadir botón Editar visible siempre (dueño y cajero), con `data-testid="btn-editar-fila"`:

```html
<td class="acciones-fila">
  <button type="button" class="link" data-testid="btn-editar-fila" (click)="editar.emit(e)">
    Editar
  </button>
  <button type="button" class="link" data-testid="btn-ingresar-fila" (click)="ingresar.emit(e)">
    Ingresar
  </button>
</td>
```

- [ ] **Step 3:** Estilos mínimos para no amontonar (gap entre links):

```css
.acciones-fila {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.85rem;
  justify-content: flex-end;
}
```

- [ ] **Step 4:** `ng build` en `frontend` (o el comando de build del repo). Expected: OK (el padre aún no escucha `editar`; el output sin suscribir no rompe).

---

### Task 3: Modal formulario-precio + orquestación

**Files:**
- Create: `frontend/src/app/inventario/componentes/componente-formulario-precio/formulario-precio.component.ts`
- Modify: `frontend/src/app/inventario/inventario.component.ts`

**Interfaces:**
- Consumes: `Existencia`, `ApiService.put`
- Inputs: `producto = input.required<Existencia>()`
- Outputs: `guardado = output<void>()`, `cerrar = output<void>()`

- [ ] **Step 1:** Crear `formulario-precio.component.ts` (standalone). Patrón visual del modal de ingreso (fondo, cabecera, acciones), más simple:

```ts
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { Existencia } from '../../models/producto';

@Component({
  selector: 'app-formulario-precio',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="modal-fondo" (click)="onFondoClick($event)" role="presentation">
      <form
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-editar-precio"
        data-testid="form-editar-precio"
        (ngSubmit)="guardar()"
        (click)="$event.stopPropagation()"
      >
        <header class="modal__cabecera">
          <div class="modal__titulo">
            <h2 id="titulo-editar-precio">Editar precio</h2>
            <p>
              {{ producto().nombre }}
              <span class="codigo">#{{ producto().numero }}</span>
            </p>
          </div>
          <button type="button" class="cerrar" (click)="cerrar.emit()" aria-label="Cerrar">×</button>
        </header>

        <div class="cuerpo">
          <label class="campo">
            <span>Precio de venta</span>
            <input
              type="number"
              step="1"
              min="0"
              [(ngModel)]="precioVenta"
              name="precioVenta"
              required
              data-testid="editar-precio"
            />
          </label>
          @if (error()) {
            <p class="aviso-error" role="alert">{{ error() }}</p>
          }
        </div>

        <div class="acciones">
          <button class="btn" type="button" (click)="cerrar.emit()">Cancelar</button>
          <button class="btn primario" type="submit" [disabled]="guardando()">
            {{ guardando() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [
    /* Reutilizar estilos de modal del formulario-ingreso (fondo, cabecera, campo, acciones).
       Modal más estrecho: max-width ~22rem. */
  ],
})
export class FormularioPrecioComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly producto = input.required<Existencia>();
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  precioVenta = 0;
  readonly error = signal('');
  readonly guardando = signal(false);

  ngOnInit() {
    const p = Number(this.producto().precioVenta);
    this.precioVenta = Number.isFinite(p) ? p : 0;
  }

  onFondoClick(ev: MouseEvent) {
    if (ev.target === ev.currentTarget) this.cerrar.emit();
  }

  guardar() {
    this.error.set('');
    const precio = Number(this.precioVenta);
    if (!Number.isFinite(precio) || precio < 0) {
      this.error.set('El precio debe ser un número mayor o igual a 0');
      return;
    }
    const e = this.producto();
    this.guardando.set(true);
    this.api
      .put(`/api/productos/${e.productoId}`, {
        nombre: e.nombre,
        categoria: e.categoria,
        unidad: e.unidad,
        precioVenta: String(precio),
        activo: true,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.guardado.emit();
        },
        error: (err) => {
          this.guardando.set(false);
          this.error.set(err?.error?.error ?? 'No se pudo actualizar el precio');
        },
      });
  }
}
```

Ajustar el mensaje de error al shape real de `plataforma.ErrorJSON` del proyecto (mismo patrón que `formulario-ingreso`).

- [ ] **Step 2:** En `inventario.component.ts`:

  - Importar `FormularioPrecioComponent`.
  - Signal: `productoEdicion = signal<Existencia | null>(null)`.
  - En template, tras el listado:

```html
<app-listado-existencias
  [existencias]="existencias()"
  [esDueno]="auth.esDueno()"
  (ingresar)="abrirIngreso($event)"
  (editar)="abrirEdicion($event)"
/>

@if (productoEdicion(); as p) {
  <app-formulario-precio
    [producto]="p"
    (guardado)="onGuardado()"
    (cerrar)="cerrarEdicion()"
  />
}
```

  - Métodos:

```ts
abrirEdicion(existencia: Existencia) {
  this.productoEdicion.set(existencia);
}

cerrarEdicion() {
  this.productoEdicion.set(null);
  this.cargar();
}
```

  - En `onGuardado()`, también cerrar edición:

```ts
this.productoEdicion.set(null);
```

  (junto a cerrar producto/ingreso existentes).

- [ ] **Step 3:** Build front:

```bash
cd frontend && npx ng build
```

Expected: exit 0.

- [ ] **Step 4:** Verificación manual (checklist de la spec):

  - Dueño y cajero: **Editar** en cada fila.
  - Modal con precio actual; guardar → tabla muestra precio nuevo.
  - Stock de la fila no cambia.
  - Dueño en Auditoría: evento con precio antes → después (actor correcto, también si fue cajero).
  - Cajero: PUT precio OK; GET auditoría 403.
  - Cancelar / precio inválido no altera datos.
  - **Ingresar** sigue igual.

---

## Self-review (plan vs spec)

| Spec | Task |
|------|------|
| Botón Editar en fila (dueño + cajero) | 2 |
| Modal solo precio | 3 |
| PUT conserva ficha; solo cambia precio | 3 |
| Abrir PUT a cajero | 1 |
| Auditoría existente de precio | 1 (sin cambios de código) |
| Stock solo Ingresar / fuera de alcance stock | — no tocar entradas |
| Carpeta `componente-formulario-precio` | 3 |
| Verificación roles + auditoría | 3 Step 4 |

Sin placeholders pendientes.
