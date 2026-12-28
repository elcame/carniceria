# Inventario unificado (producto + ingreso)

## Objetivo

Una sola pantalla **Inventario**: sin formularios siempre visibles; alta de producto con stock inicial, proveedor y costos; reposición por fila; menú **Ingreso** eliminado.

## Decisiones

- Nuevo producto = ficha + **primer ingreso** (cantidad + costo + proveedor opcional).
- Reponer stock = acción **Ingresar** en cada fila (no hay botón global “Ingresar stock”).
- Quitar ítem de menú Ingreso; `/panel/ingreso` redirige a `/panel/inventario`.
- Sin endpoint compuesto: secuencia `POST /api/productos` + `POST /api/entradas`.
- Sucursal de la entrada = sucursal activa del panel.
- Modal anidado para crear proveedor si no existe (reutilizar formulario de proveedores).

## UI

### Página Inventario

- Cabecera: título, subtítulo de existencias, botón **Nuevo producto** (solo dueño).
- Sin formularios inline a la vista.
- Tabla de existencias (como hoy): producto, categoría, stock, precio; costo promedio solo dueño.
- Por fila (dueño): enlace/botón **Ingresar**.
- Cajeros: solo tabla (sin botones de alta/ingreso).

### Modal Nuevo producto

Campos:

- Nombre, categoría, unidad, precio de venta (ficha).
- Cantidad inicial, costo unitario (primer ingreso).
- Proveedor (select de activos + opción vacía “Sin proveedor”).
- Botón **Nuevo proveedor** → abre modal de alta; al guardar, recarga select y deja seleccionado el nuevo.

Al guardar (dueño):

1. `POST /api/productos` con ficha.
2. Si OK: `POST /api/entradas` con `productoId` nuevo, `sucursalId` activa, cantidad, `costoUnitario`, `proveedorId` opcional.
3. Si la entrada falla tras crear el producto: mensaje claro (producto ya existe; puede reponer con Ingresar).
4. Cerrar modal, refrescar existencias.

### Modal Ingresar (reposición)

- Producto fijado (nombre visible, no editable).
- Cantidad, costo unitario, proveedor (mismo patrón + Nuevo proveedor), nota opcional.
- `POST /api/entradas` y refrescar tabla.

### Modal Nuevo proveedor

- Reutilizar `app-formulario-proveedor` en overlay (mismo patrón que en Proveedores).
- Tras crear: notificar al padre para actualizar lista y selección.

## Rutas y navegación

- Quitar enlace **Ingreso** de `panel-shell`.
- En `app.routes.ts`: `path: 'ingreso'` → `redirectTo: 'inventario'` (mantener `duenoGuard` opcional en redirect; destino inventario).
- Dejar de cargar `ingreso.component` como página (eliminar o no referenciar).

## API

Sin cambios de contrato obligatorios:

| Uso | Endpoint |
|-----|----------|
| Alta ficha | `POST /api/productos` |
| Stock / costo / proveedor | `POST /api/entradas` |
| Listar proveedores activos | `GET /api/proveedores?activos=1` |
| Alta proveedor | `POST /api/proveedores` |
| Tabla | `GET /api/existencias` |

Validaciones existentes se mantienen (cantidad > 0, costo ≥ 0, proveedor activo si se envía).

## Front — estructura molecular

```
frontend/src/app/inventario/
  inventario.component.ts                 # orquesta: carga existencias, abre/cierra modales
  models/
    entrada.ts                            # ya existe
    producto.ts                           # tipado producto/existencia si hace falta
  componentes/
    componente-lista/                     # tabla + acción Ingresar
    componente-formulario-producto/       # modal nuevo producto + primer ingreso
    componente-formulario-ingreso/        # modal reponer
```

Proveedor modal: importar desde `proveedores/componentes/componente-formulario/`.

Reglas:

- Página delgada: no embeber HTML de tablas/formularios largos.
- Cada `componente-*` = una responsabilidad legible sola.
- El formulario de producto hace (o emite para que la página haga) la secuencia producto→entrada.

## Fuera de alcance

- Endpoint único “crear producto con entrada”.
- Editar/borrar productos desde esta pantalla.
- Ingreso multi-línea / carrito.
- Cambiar modelo de datos (proveedor en tabla `productos`).

## Verificación

- Dueño: Inventario sin forms visibles; Nuevo producto abre modal.
- Alta con cantidad/costo/proveedor → stock y costo promedio en tabla; compra visible en Proveedores del mes.
- Nuevo proveedor desde el modal → aparece seleccionado.
- Ingresar en fila → aumenta stock.
- Menú sin “Ingreso”; `/panel/ingreso` llega a Inventario.
- Cajero: solo listado, sin botones de escritura.
