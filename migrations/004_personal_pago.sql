ALTER TABLE personal
    ADD COLUMN IF NOT EXISTS fecha_ingreso DATE,
    ADD COLUMN IF NOT EXISTS dia_pago SMALLINT NOT NULL DEFAULT 1
        CHECK (dia_pago BETWEEN 1 AND 31),
    ADD COLUMN IF NOT EXISTS frecuencia_pago TEXT NOT NULL DEFAULT 'mensual'
        CHECK (frecuencia_pago IN ('mensual', 'quincenal'));

-- Migrar datos previos si existían
UPDATE personal
SET fecha_ingreso = COALESCE(fecha_ingreso, fecha_pago)
WHERE fecha_ingreso IS NULL AND fecha_pago IS NOT NULL;
