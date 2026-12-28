-- Números legibles por carnicería (en lugar de mostrar hex del UUID).

ALTER TABLE productos ADD COLUMN IF NOT EXISTS numero INT;

UPDATE productos p
SET numero = sub.rn
FROM (
	SELECT id, ROW_NUMBER() OVER (PARTITION BY carniceria_id ORDER BY creado_en, id) AS rn
	FROM productos
) sub
WHERE p.id = sub.id AND (p.numero IS NULL OR p.numero = 0);

ALTER TABLE productos ALTER COLUMN numero SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_productos_carniceria_numero
	ON productos(carniceria_id, numero);

ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS numero INT;

UPDATE proveedores p
SET numero = sub.rn
FROM (
	SELECT id, ROW_NUMBER() OVER (PARTITION BY carniceria_id ORDER BY creado_en, id) AS rn
	FROM proveedores
) sub
WHERE p.id = sub.id AND (p.numero IS NULL OR p.numero = 0);

ALTER TABLE proveedores ALTER COLUMN numero SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_proveedores_carniceria_numero
	ON proveedores(carniceria_id, numero);
