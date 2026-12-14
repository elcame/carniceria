# Proveedores: resumen mensual e historial expandible

## Objetivo

En `/panel/proveedores` ver de un vistazo la inversión del mes y poder abrir, por proveedor, qué se le compró. Periodo: mes/año elegible, **mes actual por defecto**.

## Alcance

- Cartas de resumen + selector de mes.
- Filas expandibles con historial de compras del mes.
- Datos de compras viven en **inventario** (`entradas`); proveedores solo consume esas APIs.
- Sin cambios de esquema SQL (usa `entradas` + `proveedores` + `productos`).

## UI

### Selector

- Controles **Mes** y **Año** encima de las cartas.
- Al entrar: mes y año del calendario actual.
- Al cambiar mes/año: se recargan cartas; el historial abierto se recarga con el mismo filtro.

### Cuatro cartas

1. **Inversión total** — `SUM(cantidad * costo_unitario)` del periodo.
2. **Más comprado por cantidad** — producto, cantidad total, monto de ese producto.
3. **Más comprado por plata** — producto, cantidad total, monto de ese producto.
4. **Proveedor al que más se le compró** — nombre y monto total con ese proveedor.

Si no hay entradas en el mes: cartas con ceros / “Sin datos”.

### Listado + desplegable

- Tabla actual (nombre, NIT, teléfono, contacto, estado, acciones) se mantiene.
- Cada fila: control expandir/colapsar.
- Al expandir: panel debajo con compras de **ese** proveedor en el mes elegido.
  - Columnas: fecha, producto, cantidad, costo unitario, total (`cantidad * costo_unitario`).
  - Vacío: mensaje corto (“Sin compras en este mes”).
- Historial se pide al expandir (no precargar todos).

## API (inventario)

Query params con tilde: **`año`** y **`mes`** (no `anio`).

### `GET /api/entradas/resumen?año=&mes=`

Respuesta:

```json
{
  "año": 2026,
  "mes": 12,
  "inversionTotal": "1500000",
  "topCantidad": {
    "productoId": "...",
    "productoNombre": "Res",
    "cantidad": "120",
    "monto": "900000"
  },
  "topMonto": {
    "productoId": "...",
    "productoNombre": "Cerdo",
    "cantidad": "40",
    "monto": "600000"
  },
  "topProveedor": {
    "proveedorId": "...",
    "proveedorNombre": "gordo",
    "monto": "800000"
  }
}
```

- `topCantidad` / `topMonto` / `topProveedor` pueden ser `null` si no hay datos.
- Empates: se toma uno (orden estable por nombre o id).
- Solo entradas con `proveedor_id` cuentan para `topProveedor`; la inversión total incluye todas las del periodo (con o sin proveedor).
- Autorización: mismo criterio que listar entradas / dueño según rutas actuales de inventario.

### `GET /api/entradas?proveedorId=&año=&mes=`

- Ampliar listado existente con filtros opcionales.
- Cada ítem incluye `productoNombre` y `monto` (calculado).
- Sin `año`/`mes`: comportamiento actual (p. ej. últimas N).
- Con `año`/`mes`: filtro por `creada_en` en ese mes calendario.
- Con `proveedorId`: solo ese proveedor.

## Front — estructura molecular (por página)

Misma convención que inventario: la página orquesta; cada pieza vive en `componentes/componente-*`.

```
frontend/src/app/proveedores/
  proveedores.component.ts                 # solo orquesta: periodo, carga resumen/listado, modales
  models/
    proveedor.ts
  componentes/
    componente-selector-periodo/           # mes + año
    componente-cartas-resumen/             # las 4 cartas (solo presentación; recibe DTO)
    componente-lista/                      # tabla + expandir/colapsar
    componente-historial-compras/          # panel bajo la fila; llama GET /api/entradas
    componente-formulario/                 # alta/edición (mover el formulario actual aquí)
```

Inventario (dueño del dominio entradas; tipado y piezas reutilizables ahí):

```
frontend/src/app/inventario/
  inventario.component.ts
  ingreso.component.ts
  models/
    entrada.ts                             # Entrada + ResumenEntradas
  componentes/
    componente-lista/                      # (existente / a completar si aplica al stock)
```

Reglas moleculares:

- Una carpeta `componente-*` = una responsabilidad; se puede leer sola.
- La página solo importa y conecta inputs/outputs; no embebe tablas ni HTML de cartas.
- Llamados HTTP de compras (`/api/entradas`, `/api/entradas/resumen`) se tipan desde `inventario/models`; proveedores no redefine el dominio.
- `componente-historial-compras` pide el historial al expandir; `componente-cartas-resumen` no hace HTTP.
- `proveedores.component` pide el resumen y lo pasa a las cartas.

## Fuera de alcance

- Editar/borrar entradas desde proveedores.
- Gráficas.
- Filtro por sucursal en esta pantalla (salvo que el listado global de entradas ya lo exija; por defecto, carnicería completa del mes).

## Verificación

- Mes sin compras → cartas vacías / ceros; desplegable “Sin compras”.
- Registrar ingreso con proveedor → aparece en historial y mueve tops / inversión.
- Cambiar de mes → cartas e historial abiertos reflejan el nuevo periodo.
- Query y JSON usan `año`, no `anio`.
