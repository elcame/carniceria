# Editar precio desde Inventario

## Objetivo

Permitir a **dueño y cajero** cambiar el **precio de venta** de un producto desde la tabla de Inventario, sin tocar el stock. El stock sigue gestionándose solo con **Ingresar** (entradas).

## Decisiones

- Modal **Editar** = solo precio de venta.
- Stock: sin cambios en este flujo; reposición sigue en **Ingresar**.
- Roles: dueño y cajero pueden editar precio.
- Reutilizar `PUT /api/productos/{id}` (ya audita cambios de precio); abrir el endpoint a cajero además de dueño.
- Al guardar desde Inventario: conservar nombre, categoría, unidad y activo; enviar solo el precio nuevo como cambio efectivo.
- Si el precio no cambió: no escribir auditoría (el handler ya omite evento cuando no hay `CamposCambiados`).

## UI

### Listado de existencias

- En cada fila, junto a **Ingresar**: botón/enlace **Editar**.
- Visible para dueño y cajero (misma fila de acciones que Ingresar).

### Modal Editar precio

- Título: **Editar precio**.
- Producto fijado: nombre y `#numero` (solo lectura).
- Campo editable: **Precio de venta** (número ≥ 0), precargado con el valor actual.
- Acciones: Cancelar / Guardar.
- Validación front: precio finito y ≥ 0; mensaje de error si falla el API.

Al guardar:

1. `PUT /api/productos/{productoId}` con:
   - `nombre`, `categoria`, `unidad` tomados de la fila (existencia).
   - `precioVenta` = valor del formulario.
   - `activo: true` (las filas del listado solo incluyen productos activos).
2. Cerrar modal y refrescar `GET /api/existencias`.

## API

| Uso | Endpoint | Roles |
|-----|----------|--------|
| Cambiar precio | `PUT /api/productos/{id}` | dueño, cajero |
| Refrescar tabla | `GET /api/existencias` | (como hoy) |

Cambios de backend:

- En `Montar`: quitar el filtro solo-dueño de `PUT /api/productos/{id}` (mismo criterio que altas/entradas abiertas a cajero), o usar `RequiereRol("dueno", "cajero")` según el helper del proyecto.
- Contrato del body: sin cambios (`nombre`, `categoria`, `unidad`, `precioVenta`, `activo` opcional).
- Auditoría existente: resumen de cambio de precio y mapa antes/después; sin tipo de evento nuevo.

## Front — estructura

```
frontend/src/app/inventario/
  inventario.component.ts              # abre/cierra modal Editar; refresca existencias
  componentes/
    componente-lista/                  # emite editar además de ingresar
    componente-formulario-precio/      # modal solo precio (nuevo)
```

Reglas:

- Formulario de precio en carpeta propia (no mezclar con ingreso ni alta de producto).
- Página Inventario solo orquesta: carga datos, abre modales, refresca lista.

## Fuera de alcance

- Editar stock desde el modal.
- Editar nombre, categoría, unidad o activo desde Inventario.
- Endpoint PATCH solo-precio.
- Cambiar costo promedio o crear entrada al editar precio.

## Verificación

- Dueño y cajero ven **Editar** en cada fila.
- Abrir modal → precio actual precargado; guardar nuevo precio → tabla actualiza precio.
- Stock de la fila no cambia al editar precio.
- Auditoría (dueño): evento con precio anterior → nuevo y usuario correcto (incluye cajero).
- Cajero recibe 403 en Auditoría (sin cambio); sí puede PUT de precio.
- Cancelar / precio inválido no altera datos.
- **Ingresar** sigue funcionando igual.
