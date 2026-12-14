CREATE TABLE proveedores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    nit TEXT NOT NULL DEFAULT '',
    telefono TEXT NOT NULL DEFAULT '',
    contacto TEXT NOT NULL DEFAULT '',
    notas TEXT NOT NULL DEFAULT '',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_proveedores_carniceria ON proveedores(carniceria_id);

ALTER TABLE entradas
    ADD COLUMN proveedor_id UUID REFERENCES proveedores(id) ON DELETE SET NULL;

CREATE INDEX idx_entradas_proveedor ON entradas(proveedor_id);
