CREATE TABLE rol_secciones (
    rol_id UUID NOT NULL REFERENCES roles_personal(id) ON DELETE CASCADE,
    seccion TEXT NOT NULL CHECK (seccion IN (
        'sucursales', 'nomina', 'proveedores', 'ventas', 'inventario',
        'preparacion', 'clientes', 'resultado', 'auditoria'
    )),
    puede_modificar BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (rol_id, seccion)
);

INSERT INTO rol_secciones (rol_id, seccion, puede_modificar)
SELECT r.id, s.seccion, TRUE
FROM roles_personal r
CROSS JOIN (
    VALUES ('ventas'), ('inventario'), ('preparacion'), ('clientes'), ('resultado')
) AS s(seccion);
