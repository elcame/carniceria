ALTER TABLE personal
    ADD COLUMN usuario_id UUID UNIQUE REFERENCES usuarios(id);

CREATE INDEX idx_personal_usuario ON personal(usuario_id);
