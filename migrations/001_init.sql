CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE carnicerias (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    nit TEXT NOT NULL DEFAULT '',
    telefono TEXT NOT NULL DEFAULT '',
    direccion TEXT NOT NULL DEFAULT '',
    creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sucursales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    direccion TEXT NOT NULL DEFAULT '',
    formato_impresion TEXT NOT NULL DEFAULT 'ticket80'
        CHECK (formato_impresion IN ('ticket80', 'ticket58', 'carta')),
    activa BOOLEAN NOT NULL DEFAULT TRUE,
    creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sucursales_carniceria ON sucursales(carniceria_id);

CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    nombre TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('dueno', 'cajero')),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (carniceria_id, email)
);

CREATE INDEX idx_usuarios_email ON usuarios(email);

CREATE TABLE usuario_sucursales (
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    sucursal_id UUID NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, sucursal_id)
);

CREATE TABLE productos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'otro'
        CHECK (categoria IN ('res', 'cerdo', 'pollo', 'embutido', 'preparado', 'otro')),
    unidad TEXT NOT NULL DEFAULT 'kg' CHECK (unidad IN ('kg', 'unidad')),
    precio_venta NUMERIC(14, 2) NOT NULL CHECK (precio_venta >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_productos_carniceria ON productos(carniceria_id);

CREATE TABLE existencias (
    sucursal_id UUID NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    cantidad NUMERIC(14, 3) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
    costo_promedio NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (costo_promedio >= 0),
    PRIMARY KEY (sucursal_id, producto_id)
);

CREATE TABLE entradas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    sucursal_id UUID NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    cantidad NUMERIC(14, 3) NOT NULL CHECK (cantidad > 0),
    costo_unitario NUMERIC(14, 4) NOT NULL CHECK (costo_unitario >= 0),
    nota TEXT NOT NULL DEFAULT '',
    creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_entradas_sucursal ON entradas(sucursal_id, creada_en DESC);

CREATE TABLE preparaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    sucursal_id UUID NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    producto_resultado_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    peso_resultado NUMERIC(14, 3) NOT NULL CHECK (peso_resultado > 0),
    merma_kg NUMERIC(14, 3) NOT NULL CHECK (merma_kg >= 0),
    costo_sugerido NUMERIC(14, 4) NOT NULL DEFAULT 0,
    precio_venta_aplicado NUMERIC(14, 2) NOT NULL DEFAULT 0,
    creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE preparacion_insumos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    preparacion_id UUID NOT NULL REFERENCES preparaciones(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    peso NUMERIC(14, 3) NOT NULL CHECK (peso > 0),
    costo_unitario NUMERIC(14, 4) NOT NULL DEFAULT 0
);

CREATE TABLE clientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL DEFAULT '',
    documento TEXT NOT NULL DEFAULT '',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_clientes_carniceria ON clientes(carniceria_id);

CREATE TABLE consecutivos (
    carniceria_id UUID PRIMARY KEY REFERENCES carnicerias(id) ON DELETE CASCADE,
    ultimo BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE ventas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    sucursal_id UUID NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    cliente_id UUID REFERENCES clientes(id) ON DELETE SET NULL,
    consecutivo BIGINT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'vigente' CHECK (estado IN ('vigente', 'anulada')),
    total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    motivo_anulacion TEXT NOT NULL DEFAULT '',
    anulada_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    anulada_en TIMESTAMPTZ,
    creada_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (carniceria_id, consecutivo)
);

CREATE INDEX idx_ventas_sucursal_dia ON ventas(sucursal_id, creada_en DESC);

CREATE TABLE venta_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venta_id UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    cantidad NUMERIC(14, 3) NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(14, 2) NOT NULL CHECK (precio_unitario >= 0),
    costo_unitario NUMERIC(14, 4) NOT NULL DEFAULT 0,
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0
);

CREATE TABLE gastos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    sucursal_id UUID NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    categoria TEXT NOT NULL
        CHECK (categoria IN ('nomina', 'luz', 'arriendo', 'agua', 'otro')),
    monto NUMERIC(14, 2) NOT NULL CHECK (monto >= 0),
    nota TEXT NOT NULL DEFAULT '',
    nombre_empleado TEXT NOT NULL DEFAULT '',
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_gastos_sucursal_fecha ON gastos(sucursal_id, fecha DESC);
