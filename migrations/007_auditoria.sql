-- Bitácora de auditoría de cambios del negocio (solo lectura, inmutable).

CREATE TABLE auditoria_eventos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    sucursal_id UUID REFERENCES sucursales(id) ON DELETE SET NULL,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    rol TEXT NOT NULL CHECK (rol IN ('dueno', 'cajero')),
    accion TEXT NOT NULL CHECK (accion IN ('crear', 'modificar', 'eliminar', 'anular')),
    entidad TEXT NOT NULL,
    entidad_id UUID,
    resumen TEXT NOT NULL,
    anterior JSONB,
    nuevo JSONB,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_auditoria_carniceria_fecha
    ON auditoria_eventos(carniceria_id, creado_en DESC);

CREATE INDEX idx_auditoria_carniceria_entidad
    ON auditoria_eventos(carniceria_id, entidad, creado_en DESC);

CREATE INDEX idx_auditoria_carniceria_usuario
    ON auditoria_eventos(carniceria_id, usuario_id, creado_en DESC);
