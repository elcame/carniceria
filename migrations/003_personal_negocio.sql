-- Roles inventados por el dueño (preparador, domiciliario, etc.)
CREATE TABLE roles_personal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_roles_personal_nombre
    ON roles_personal (carniceria_id, lower(nombre));

CREATE INDEX idx_roles_personal_carniceria ON roles_personal(carniceria_id);

-- Personas del equipo (no necesariamente usuarios de login)
CREATE TABLE personal (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    rol_id UUID NOT NULL REFERENCES roles_personal(id) ON DELETE RESTRICT,
    sucursal_id UUID REFERENCES sucursales(id) ON DELETE SET NULL,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL DEFAULT '',
    ganancia NUMERIC(14, 2) NOT NULL DEFAULT 0,
    fecha_pago DATE,
    pagado BOOLEAN NOT NULL DEFAULT FALSE,
    documento_ruta TEXT NOT NULL DEFAULT '',
    documento_nombre TEXT NOT NULL DEFAULT '',
    documento_tipo TEXT NOT NULL DEFAULT '',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_personal_carniceria ON personal(carniceria_id);
CREATE INDEX idx_personal_rol ON personal(rol_id);
CREATE INDEX idx_personal_sucursal ON personal(sucursal_id);
