CREATE TABLE personal_pagos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    carniceria_id UUID NOT NULL REFERENCES carnicerias(id) ON DELETE CASCADE,
    personal_id UUID NOT NULL REFERENCES personal(id) ON DELETE CASCADE,
    fecha_pago DATE NOT NULL,
    monto NUMERIC(14, 2) NOT NULL,
    periodo_etiqueta TEXT NOT NULL DEFAULT '',
    documento_ruta TEXT NOT NULL DEFAULT '',
    documento_nombre TEXT NOT NULL DEFAULT '',
    documento_tipo TEXT NOT NULL DEFAULT '',
    nota TEXT NOT NULL DEFAULT '',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_personal_pagos_persona ON personal_pagos(personal_id, fecha_pago DESC);
CREATE INDEX idx_personal_pagos_carniceria ON personal_pagos(carniceria_id);
