CREATE TABLE venta_pagos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venta_id UUID NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
    medio TEXT NOT NULL CHECK (medio IN ('efectivo', 'nequi', 'transferencia')),
    monto NUMERIC(14, 2) NOT NULL CHECK (monto > 0),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_venta_pagos_venta ON venta_pagos(venta_id);
