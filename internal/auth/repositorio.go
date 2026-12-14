package auth

import (
	"context"
	"errors"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repositorio struct {
	db *pgxpool.Pool
}

func NuevoRepositorio(db *pgxpool.Pool) *Repositorio {
	return &Repositorio{db: db}
}

type usuarioFila struct {
	ID           uuid.UUID
	CarniceriaID uuid.UUID
	Email        string
	PasswordHash string
	Nombre       string
	Rol          string
	Activo       bool
}

func (r *Repositorio) Registrar(ctx context.Context, req RegistroRequest, hash string) (usuarioFila, uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	defer tx.Rollback(ctx)

	var carniceriaID uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO carnicerias(nombre, nit, telefono, direccion)
		VALUES($1,$2,$3,$4) RETURNING id`,
		strings.TrimSpace(req.CarniceriaNombre),
		strings.TrimSpace(req.NIT),
		strings.TrimSpace(req.Telefono),
		strings.TrimSpace(req.Direccion),
	).Scan(&carniceriaID)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}

	sucursalNombre := strings.TrimSpace(req.SucursalNombre)
	if sucursalNombre == "" {
		sucursalNombre = "Principal"
	}
	var sucursalID uuid.UUID
	err = tx.QueryRow(ctx, `
		INSERT INTO sucursales(carniceria_id, nombre, direccion)
		VALUES($1,$2,$3) RETURNING id`,
		carniceriaID, sucursalNombre, strings.TrimSpace(req.SucursalDireccion),
	).Scan(&sucursalID)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}

	var u usuarioFila
	err = tx.QueryRow(ctx, `
		INSERT INTO usuarios(carniceria_id, email, password_hash, nombre, rol)
		VALUES($1,$2,$3,$4,'dueno')
		RETURNING id, carniceria_id, email, password_hash, nombre, rol, activo`,
		carniceriaID, strings.ToLower(strings.TrimSpace(req.Email)), hash, strings.TrimSpace(req.Nombre),
	).Scan(&u.ID, &u.CarniceriaID, &u.Email, &u.PasswordHash, &u.Nombre, &u.Rol, &u.Activo)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}

	if _, err := tx.Exec(ctx, `INSERT INTO consecutivos(carniceria_id, ultimo) VALUES($1,0)`, carniceriaID); err != nil {
		return usuarioFila{}, uuid.Nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	return u, sucursalID, nil
}

func (r *Repositorio) BuscarPorEmail(ctx context.Context, email string) (usuarioFila, error) {
	var u usuarioFila
	err := r.db.QueryRow(ctx, `
		SELECT id, carniceria_id, email, password_hash, nombre, rol, activo
		FROM usuarios WHERE lower(email)=$1 AND activo=TRUE
		LIMIT 1`, strings.ToLower(strings.TrimSpace(email)),
	).Scan(&u.ID, &u.CarniceriaID, &u.Email, &u.PasswordHash, &u.Nombre, &u.Rol, &u.Activo)
	if errors.Is(err, pgx.ErrNoRows) {
		return usuarioFila{}, errors.New("credenciales inválidas")
	}
	return u, err
}

func (r *Repositorio) PrimeraSucursalDueno(ctx context.Context, carniceriaID uuid.UUID) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT id FROM sucursales
		WHERE carniceria_id=$1 AND activa=TRUE
		ORDER BY creada_en ASC LIMIT 1`, carniceriaID).Scan(&id)
	return id, err
}

func (r *Repositorio) PrimeraSucursalCajero(ctx context.Context, usuarioID uuid.UUID) (uuid.UUID, error) {
	var id uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT s.id FROM sucursales s
		JOIN usuario_sucursales us ON us.sucursal_id=s.id
		WHERE us.usuario_id=$1 AND s.activa=TRUE
		ORDER BY s.creada_en ASC LIMIT 1`, usuarioID).Scan(&id)
	return id, err
}

func (r *Repositorio) CrearCajero(ctx context.Context, carniceriaID uuid.UUID, req CrearCajeroRequest, hash string) (UsuarioVista, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return UsuarioVista{}, err
	}
	defer tx.Rollback(ctx)

	var u UsuarioVista
	err = tx.QueryRow(ctx, `
		INSERT INTO usuarios(carniceria_id, email, password_hash, nombre, rol)
		VALUES($1,$2,$3,$4,'cajero')
		RETURNING id, email, nombre, rol, activo`,
		carniceriaID,
		strings.ToLower(strings.TrimSpace(req.Email)),
		hash,
		strings.TrimSpace(req.Nombre),
	).Scan(&u.ID, &u.Email, &u.Nombre, &u.Rol, &u.Activo)
	if err != nil {
		return UsuarioVista{}, err
	}

	for _, sid := range req.Sucursales {
		var ok bool
		err = tx.QueryRow(ctx, `
			SELECT EXISTS(
				SELECT 1 FROM sucursales WHERE id=$1 AND carniceria_id=$2 AND activa=TRUE
			)`, sid, carniceriaID).Scan(&ok)
		if err != nil {
			return UsuarioVista{}, err
		}
		if !ok {
			return UsuarioVista{}, errors.New("sucursal inválida")
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO usuario_sucursales(usuario_id, sucursal_id) VALUES($1,$2)
			ON CONFLICT DO NOTHING`, u.ID, sid); err != nil {
			return UsuarioVista{}, err
		}
		u.Sucursales = append(u.Sucursales, sid)
	}

	if err := tx.Commit(ctx); err != nil {
		return UsuarioVista{}, err
	}
	return u, nil
}

func (r *Repositorio) ListarCajeros(ctx context.Context, carniceriaID uuid.UUID) ([]UsuarioVista, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id, email, nombre, rol, activo
		FROM usuarios WHERE carniceria_id=$1 AND rol='cajero'
		ORDER BY nombre`, carniceriaID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []UsuarioVista
	for rows.Next() {
		var u UsuarioVista
		if err := rows.Scan(&u.ID, &u.Email, &u.Nombre, &u.Rol, &u.Activo); err != nil {
			return nil, err
		}
		srows, err := r.db.Query(ctx, `SELECT sucursal_id FROM usuario_sucursales WHERE usuario_id=$1`, u.ID)
		if err != nil {
			return nil, err
		}
		for srows.Next() {
			var sid uuid.UUID
			if err := srows.Scan(&sid); err != nil {
				srows.Close()
				return nil, err
			}
			u.Sucursales = append(u.Sucursales, sid)
		}
		srows.Close()
		out = append(out, u)
	}
	return out, rows.Err()
}

func (r *Repositorio) SetActivo(ctx context.Context, carniceriaID, usuarioID uuid.UUID, activo bool) error {
	tag, err := r.db.Exec(ctx, `
		UPDATE usuarios SET activo=$1
		WHERE id=$2 AND carniceria_id=$3 AND rol='cajero'`, activo, usuarioID, carniceriaID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return errors.New("cajero no encontrado")
	}
	return nil
}
