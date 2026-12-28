ALTER TABLE personal_pagos
    ADD COLUMN IF NOT EXISTS periodo_fecha DATE;

-- Día de nómina dentro del mes de `base`, sin pasarse al mes siguiente.
CREATE OR REPLACE FUNCTION personal_dia_en_mes(base date, dia integer)
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT LEAST(
        (date_trunc('month', base)::date + (GREATEST(dia, 1) - 1)),
        ((date_trunc('month', base) + INTERVAL '1 month' - INTERVAL '1 day')::date)
    );
$$;

-- Los pagos ya registrados cubren el periodo que su fecha y su día de pago
-- describen: anticipado o a tiempo queda en esa quincena, no en la siguiente.
UPDATE personal_pagos pp
SET periodo_fecha = x.periodo
FROM (
    SELECT
        pp2.id,
        CASE
            WHEN p.frecuencia_pago = 'quincenal'
                 AND EXTRACT(DAY FROM pp2.fecha_pago) > p.dia_pago + 7
                THEN personal_dia_en_mes(pp2.fecha_pago, p.dia_pago + 15)
            ELSE personal_dia_en_mes(pp2.fecha_pago, p.dia_pago)
        END AS periodo
    FROM personal_pagos pp2
    JOIN personal p ON p.id = pp2.personal_id
    WHERE pp2.periodo_fecha IS NULL
) x
WHERE pp.id = x.id
  AND pp.periodo_fecha IS NULL;

DROP FUNCTION personal_dia_en_mes(date, integer);

CREATE INDEX IF NOT EXISTS idx_personal_pagos_periodo
    ON personal_pagos (personal_id, periodo_fecha);
