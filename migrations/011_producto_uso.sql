ALTER TABLE productos ADD COLUMN IF NOT EXISTS uso TEXT NOT NULL DEFAULT 'terminado';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'productos_uso_check'
  ) THEN
    ALTER TABLE productos
      ADD CONSTRAINT productos_uso_check CHECK (uso IN ('terminado', 'preparacion'));
  END IF;
END $$;
