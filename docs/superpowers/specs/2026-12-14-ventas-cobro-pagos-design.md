# Ventas: formato panel + cobro con medios y deuda abierta

## Objetivo

Reformatear **Ventas** al patrón del panel (página delgada, modal, componentes por responsabilidad) y permitir cobro inmediato con uno o varios medios (`efectivo`, `nequi`, `transferencia`), dejando saldo como deuda abierta ligada a un cliente.

## Contexto y fases

Este spec es el **módulo 1** de un trabajo mayor:

1. **Ventas + cobro + deuda al momento** (este documento)
2. **Caja / Billetera** — efectivo en caja; Nequi/transferencia a billetera; descarga Caja → Billetera
3. **Abonos posteriores** — registrar pagos contra saldo pendiente (reutiliza `venta_pagos`)

Fuera de este spec: movimientos de caja/billetera, pantalla dedicada de abonos, plan de cuotas con fechas fijas.

## Decisiones

- UI: listado del día + botón **Nueva venta**; el cobro completo vive en un modal.
- Tras cobro exitoso: cerrar modal, limpiar ticket, refrescar listado.
- API en dos pasos (mismo clic en UI): `POST /api/ventas` → `POST /api/ventas/{id}/pagos` → impresión.
- Pagar enseguida es el caso normal; los pagos se arman en el modal antes de confirmar.
- Deuda = saldo abierto (el cliente paga lo que pueda cuando pueda); sin calendario de cuotas.
- Cliente obligatorio si, tras los pagos del cobro, `saldo > 0` (incluye sin pagos); si cubre el total, cliente opcional.
- En create, flag `conSaldo` cuando el pagado proyectado < total, para exigir cliente en backend aunque los pagos vayan después.
- Cliente se puede elegir o crear desde el modal de venta.
- **No** denormalizar `pagado`/`saldo` en `ventas`: siempre calcular desde `venta_pagos`.
- Restricción dura: la suma de pagos nunca puede superar el saldo / total adeudado.
- Módulo 1 solo **registra** el medio de pago; no mueve saldos de Caja/Billetera.

## UI

### Página Ventas

- Cabecera: título, subtítulo, botón **Nueva venta**.
- Sin formularios inline.
- Tabla **Hoy**: `#`, cliente (si hay), total, pagado, saldo, estado, acciones.
- Acciones por fila: **Anular** (vigente), **Reimprimir**.
- Abonar saldo pendiente: fuera de alcance aquí (módulo 3); la tabla sí muestra `pagado`/`saldo` calculados.

### Modal Nueva venta

1. Líneas: producto, cantidad/kg, precio unitario; agregar/quitar.
2. Cliente: buscador/selector + **Nuevo cliente** (modal anidado o flujo corto).
3. Pagos: una o más filas con medio + monto (efectivo / nequi / transferencia).
4. Resumen: total, pagado, saldo (live en cliente).
5. **Cobrar e imprimir**: crea venta → registra pagos → imprime → cierra y refresca.

Validación en UI (además del backend):

- Al menos una línea.
- Suma de montos de pago ≤ total.
- Si suma de pagos < total → cliente obligatorio.
- Montos de pago > 0.

## Modelo de datos

### `ventas` (existente)

Sin columnas `pagado`/`saldo`. Se mantienen `total`, `cliente_id`, `estado` (`vigente` | `anulada`), etc.

### Nueva tabla `venta_pagos`

| Columna     | Tipo           | Notas                                      |
|-------------|----------------|--------------------------------------------|
| id          | UUID PK        |                                            |
| venta_id    | UUID FK        | → `ventas`, ON DELETE CASCADE              |
| medio       | TEXT           | `efectivo` \| `nequi` \| `transferencia`   |
| monto       | NUMERIC(14,2)  | CHECK (monto > 0)                          |
| usuario_id  | UUID FK        | quien registró el pago                     |
| creado_en   | TIMESTAMPTZ    | default now()                              |

Índice por `venta_id` para sumar en listados.

### Cálculo

- `pagado` = `SUM(venta_pagos.monto)` de la venta (0 si no hay filas).
- `saldo` = `venta.total - pagado`.
- El API devuelve ambos en listado y detalle.

## API

| Uso | Endpoint |
|-----|----------|
| Listar del día | `GET /api/ventas` — incluye `pagado`, `saldo`, datos de cliente si aplica |
| Detalle | `GET /api/ventas/{id}` — ítems + pagos + `pagado`/`saldo` |
| Crear venta | `POST /api/ventas` — `items`, `clienteId`, y flag `conSaldo` (ver abajo) |
| Registrar pagos | `POST /api/ventas/{id}/pagos` — `{ "pagos": [{ "medio", "monto" }] }` |
| Anular | `POST /api/ventas/{id}/anular` — sin cambio de contrato; venta anulada no acepta nuevos pagos |

### Flag `conSaldo`

Como los pagos van en un segundo request, el create no puede inferir la deuda. El front envía `conSaldo: true` cuando el pagado proyectado en el modal es **menor** que el total (incluye “sin pagos” = deuda total).

- `conSaldo: true` → `clienteId` **obligatorio** en el create.
- `conSaldo: false` u omitido → cliente opcional; se espera que los pagos cubran el total (si luego quedan cortos y no hay cliente, falla el POST de pagos).

### Contrato de creación (UI orquesta)

1. Validar en front: líneas, tope de pagos, cliente si pagado < total.
2. `POST /api/ventas` con ítems, `conSaldo` según proyección, y `clienteId` si aplica.
3. Si hay pagos en el modal: `POST /api/ventas/{id}/pagos`.
4. Si no hay pagos (`conSaldo: true` y deuda total): no se llama a pagos; la venta queda con saldo = total y cliente.
5. Si el paso 3 falla: mensaje claro (“venta creada; no se registraron los pagos”); el listado mostrará saldo = total hasta que existan pagos (reintento dedicado = módulo 3).
6. Impresión como hoy (`/api/impresion/imprimir/{id}`).

### Validaciones backend en `POST .../pagos`

- Venta existe, misma carnicería/sucursal de sesión, estado `vigente`.
- Lista `pagos` no vacía.
- Cada medio ∈ {efectivo, nequi, transferencia}; cada monto > 0.
- `suma(montos) ≤ saldo_actual` (saldo_actual = total − suma pagos previos). Nunca se permite pagar de más.
- Si después del insert `saldo > 0` y la venta no tiene `cliente_id` → 400.

### Validaciones al crear venta

- Al menos un ítem; stock/reglas actuales se mantienen.
- Si `clienteId` viene informado, debe existir y ser de la carnicería.
- Si `conSaldo: true` → exigir `clienteId`.
- No se exigen pagos en el create (llegan en el segundo paso o no, si es deuda total).

## Front — estructura

```
frontend/src/app/ventas/
  ventas.component.ts                 # orquesta listado + modal + secuencia cobro
  models/
    venta.ts
  componentes/
    componente-lista/                 # tabla Hoy + anular/reimprimir
    componente-formulario-venta/      # modal: orquesta líneas, cliente, pagos, resumen
    componente-linea/                 # alta/baja de líneas del ticket
    componente-pagos/                 # filas medio + monto; tope = saldo
```

Alta de cliente desde el modal: mismo espíritu que “Nuevo proveedor” en Inventario (formulario reutilizable o modal anidado).

Reglas:

- Página delgada.
- Cada `componente-*` con una responsabilidad legible sola.
- `data-tour` existentes se preservan o se equivalen (`pagina-ventas`, `form-venta`, `btn-cobrar`, etc.).

## Errores y edge cases

- Pago mayor al saldo → 400 con mensaje claro.
- Venta anulada → no acepta pagos.
- Create OK + pagos fallan → venta vigente con saldo = total; UI lo comunica.
- Anulación: comportamiento actual de inventario; pagos quedan históricos de la venta anulada (no se borran; la venta no cuenta como cobrable). Detalle de impacto en Resultado/Caja se define en módulos posteriores.

## Verificación

- Página: solo listado + Nueva venta; modal con líneas, cliente, pagos.
- Cobro total en efectivo (o mixto) sin cliente → OK; pagado = total, saldo = 0.
- Cobro parcial → exige cliente; listado muestra saldo correcto.
- Intentar pago que excede saldo → rechazado (UI y API).
- Crear cliente desde el modal y usarlo en la misma venta.
- Anular / reimprimir siguen funcionando.
- Sin movimientos de Caja/Billetera en este módulo.
