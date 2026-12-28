CREATE TABLE IF NOT EXISTS preparacion_resultados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    preparacion_id UUID NOT NULL REFERENCES preparaciones(id) ON DELETE CASCADE,
    producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    peso NUMERIC(14, 3) NOT NULL CHECK (peso > 0),
    precio_venta NUMERIC(14, 2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_preparacion_resultados_prep
    ON preparacion_resultados(preparacion_id);

INSERT INTO preparacion_resultados (preparacion_id, producto_id, peso, precio_venta)
SELECT pr.id, pr.producto_resultado_id, pr.peso_resultado, pr.precio_venta_aplicado
FROM preparaciones pr
WHERE NOT EXISTS (
    SELECT 1 FROM preparacion_resultados r WHERE r.preparacion_id = pr.id
);
