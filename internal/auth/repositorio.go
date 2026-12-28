package auth

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
)

type Repositorio struct {
	db  *tienda.Cliente
	aud *auditoria.Registrador
}

func NuevoRepositorio(db *tienda.Cliente, aud *auditoria.Registrador) *Repositorio {
	return &Repositorio{db: db, aud: aud}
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

func usuarioDe(id uuid.UUID, m map[string]any) usuarioFila {
	return usuarioFila{
		ID:           id,
		CarniceriaID: tienda.UUID(m, "carniceriaId"),
		Email:        tienda.Cadena(m, "email"),
		PasswordHash: tienda.Cadena(m, "passwordHash"),
		Nombre:       tienda.Cadena(m, "nombre"),
		Rol:          tienda.Cadena(m, "rol"),
		Activo:       tienda.Bool(m, "activo"),
	}
}

func (r *Repositorio) Registrar(ctx context.Context, req RegistroRequest, hash string) (usuarioFila, uuid.UUID, error) {
	email := strings.ToLower(strings.TrimSpace(req.Email))
	existentes, err := r.db.Donde(ctx, "usuarios", "email", email)
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	if len(existentes) > 0 {
		return usuarioFila{}, uuid.Nil, errors.New("ese correo ya tiene cuenta")
	}

	carniceriaID := uuid.New()
	sucursalID := uuid.New()
	usuarioID := uuid.New()
	ahora := time.Now()
	sucursalNombre := strings.TrimSpace(req.SucursalNombre)
	if sucursalNombre == "" {
		sucursalNombre = "Principal"
	}
	u := usuarioFila{
		ID: usuarioID, CarniceriaID: carniceriaID, Email: email,
		PasswordHash: hash, Nombre: strings.TrimSpace(req.Nombre), Rol: "dueno", Activo: true,
	}

	err = r.db.EnTx(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		if err := tx.Set(r.db.Ref("carnicerias", carniceriaID.String()), map[string]any{
			"nombre":    strings.TrimSpace(req.CarniceriaNombre),
			"nit":       strings.TrimSpace(req.NIT),
			"telefono":  strings.TrimSpace(req.Telefono),
			"direccion": strings.TrimSpace(req.Direccion),
			"creadaEn":  ahora,
		}); err != nil {
			return err
		}
		if err := tx.Set(r.db.Ref("sucursales", sucursalID.String()), map[string]any{
			"carniceriaId":     carniceriaID.String(),
			"nombre":           sucursalNombre,
			"direccion":        strings.TrimSpace(req.SucursalDireccion),
			"formatoImpresion": "ticket80",
			"activa":           true,
			"creadaEn":         ahora,
		}); err != nil {
			return err
		}
		if err := tx.Set(r.db.Ref("usuarios", usuarioID.String()), map[string]any{
			"carniceriaId": carniceriaID.String(),
			"email":        email,
			"passwordHash": hash,
			"nombre":       u.Nombre,
			"rol":          "dueno",
			"activo":       true,
			"creadoEn":     ahora,
		}); err != nil {
			return err
		}
		return tx.Set(r.db.Ref("consecutivos", carniceriaID.String()), map[string]any{
			"ultimo":           int64(0),
			"productoNumero":   0,
			"proveedorNumero":  0,
		})
	})
	if err != nil {
		return usuarioFila{}, uuid.Nil, err
	}
	return u, sucursalID, nil
}

func (r *Repositorio) BuscarPorEmail(ctx context.Context, email string) (usuarioFila, error) {
	u, err := r.BuscarCuentaPorEmail(ctx, email)
	if err != nil {
		return usuarioFila{}, err
	}
	if u == nil || !u.Activo {
		return usuarioFila{}, errors.New("credenciales inválidas")
	}
	return *u, nil
}

func (r *Repositorio) BuscarCuentaPorEmail(ctx context.Context, email string) (*usuarioFila, error) {
	docs, err := r.db.Donde(ctx, "usuarios", "email", strings.ToLower(strings.TrimSpace(email)))
	if err != nil {
		return nil, err
	}
	var inactiva *usuarioFila
	for _, doc := range docs {
		u := usuarioDe(tienda.ID(doc), tienda.Datos(doc))
		if u.Activo {
			return &u, nil
		}
		copia := u
		inactiva = &copia
	}
	return inactiva, nil
}

func (r *Repositorio) PrimeraSucursalDueno(ctx context.Context, carniceriaID uuid.UUID) (uuid.UUID, error) {
	docs, err := r.db.Donde(ctx, "sucursales", "carniceriaId", carniceriaID.String())
	if err != nil {
		return uuid.Nil, err
	}
	type fila struct {
		id uuid.UUID
		t  time.Time
	}
	var activas []fila
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if !tienda.Bool(m, "activa") {
			continue
		}
		activas = append(activas, fila{id: tienda.ID(doc), t: tienda.Fecha(m, "creadaEn")})
	}
	sort.Slice(activas, func(i, j int) bool { return activas[i].t.Before(activas[j].t) })
	if len(activas) == 0 {
		return uuid.Nil, errors.New("usuario sin sucursal asignada")
	}
	return activas[0].id, nil
}

func (r *Repositorio) PrimeraSucursalCajero(ctx context.Context, usuarioID uuid.UUID) (uuid.UUID, error) {
	links, err := r.db.Donde(ctx, "usuarioSucursales", "usuarioId", usuarioID.String())
	if err != nil {
		return uuid.Nil, err
	}
	type fila struct {
		id uuid.UUID
		t  time.Time
	}
	var activas []fila
	for _, link := range links {
		sid := tienda.UUID(tienda.Datos(link), "sucursalId")
		m, err := r.db.Leer(ctx, "sucursales", sid.String())
		if err != nil {
			return uuid.Nil, err
		}
		if m == nil || !tienda.Bool(m, "activa") {
			continue
		}
		activas = append(activas, fila{id: sid, t: tienda.Fecha(m, "creadaEn")})
	}
	sort.Slice(activas, func(i, j int) bool { return activas[i].t.Before(activas[j].t) })
	if len(activas) == 0 {
		return uuid.Nil, errors.New("usuario sin sucursal asignada")
	}
	return activas[0].id, nil
}

func (r *Repositorio) CrearCajero(ctx context.Context, s plataforma.Sesion, req CrearCajeroRequest, hash string) (UsuarioVista, error) {
	email := strings.ToLower(strings.TrimSpace(req.Email))
	existentes, err := r.db.Donde(ctx, "usuarios", "email", email)
	if err != nil {
		return UsuarioVista{}, err
	}
	if len(existentes) > 0 {
		return UsuarioVista{}, errors.New("ese correo ya tiene cuenta")
	}
	u := UsuarioVista{
		ID: uuid.New(), Email: email, Nombre: strings.TrimSpace(req.Nombre), Rol: "cajero", Activo: true,
	}
	var sucNombres []string
	err = r.db.EnTx(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		sucNombres = nil
		u.Sucursales = nil
		for _, sid := range req.Sucursales {
			m, err := tienda.TxLeer(tx, r.db.Ref("sucursales", sid.String()))
			if err != nil {
				return err
			}
			if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() || !tienda.Bool(m, "activa") {
				return errors.New("sucursal inválida")
			}
			u.Sucursales = append(u.Sucursales, sid)
			sucNombres = append(sucNombres, tienda.Cadena(m, "nombre"))
		}
		if err := tx.Set(r.db.Ref("usuarios", u.ID.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"email":        email,
			"passwordHash": hash,
			"nombre":       u.Nombre,
			"rol":          "cajero",
			"activo":       true,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		for _, sid := range u.Sucursales {
			if err := tx.Set(r.db.Ref("usuarioSucursales", tienda.ClavePar(u.ID, sid)), map[string]any{
				"usuarioId":  u.ID.String(),
				"sucursalId": sid.String(),
			}); err != nil {
				return err
			}
		}
		ev := auditoria.DesdeSesion(
			s, auditoria.AccionCrear, auditoria.EntidadCajero, auditoria.IDPtr(u.ID),
			fmt.Sprintf("%s creó al cajero %s", auditoria.NombreActor(s), u.Nombre),
			nil,
			map[string]any{"nombre": u.Nombre, "email": u.Email, "activo": u.Activo, "sucursales": sucNombres},
		)
		return r.aud.EnTx(ctx, tx, ev)
	})
	return u, err
}

func (r *Repositorio) ListarCajeros(ctx context.Context, carniceriaID uuid.UUID) ([]UsuarioVista, error) {
	docs, err := r.db.Donde(ctx, "usuarios", "carniceriaId", carniceriaID.String())
	if err != nil {
		return nil, err
	}
	var out []UsuarioVista
	for _, doc := range docs {
		m := tienda.Datos(doc)
		if tienda.Cadena(m, "rol") != "cajero" {
			continue
		}
		u := UsuarioVista{
			ID: tienda.ID(doc), Email: tienda.Cadena(m, "email"), Nombre: tienda.Cadena(m, "nombre"),
			Rol: "cajero", Activo: tienda.Bool(m, "activo"),
		}
		links, err := r.db.Donde(ctx, "usuarioSucursales", "usuarioId", u.ID.String())
		if err != nil {
			return nil, err
		}
		for _, link := range links {
			u.Sucursales = append(u.Sucursales, tienda.UUID(tienda.Datos(link), "sucursalId"))
		}
		out = append(out, u)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Nombre < out[j].Nombre })
	return out, nil
}

func (r *Repositorio) SetActivo(ctx context.Context, s plataforma.Sesion, usuarioID uuid.UUID, activo bool) error {
	return r.db.EnTx(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		m, err := tienda.TxLeer(tx, r.db.Ref("usuarios", usuarioID.String()))
		if err != nil {
			return err
		}
		if m == nil || tienda.Cadena(m, "carniceriaId") != s.CarniceriaID.String() || tienda.Cadena(m, "rol") != "cajero" {
			return errors.New("cajero no encontrado")
		}
		prev := tienda.Bool(m, "activo")
		nombre := tienda.Cadena(m, "nombre")
		if err := tx.Update(r.db.Ref("usuarios", usuarioID.String()), []firestore.Update{{Path: "activo", Value: activo}}); err != nil {
			return err
		}
		if ant, nvo, hay := auditoria.CamposCambiados(map[string]any{"activo": prev}, map[string]any{"activo": activo}); hay {
			resumen := fmt.Sprintf("%s desactivó al cajero %s", auditoria.NombreActor(s), nombre)
			if activo {
				resumen = fmt.Sprintf("%s activó al cajero %s", auditoria.NombreActor(s), nombre)
			}
			ev := auditoria.DesdeSesion(s, auditoria.AccionModificar, auditoria.EntidadCajero, auditoria.IDPtr(usuarioID), resumen, ant, nvo)
			return r.aud.EnTx(ctx, tx, ev)
		}
		return nil
	})
}
