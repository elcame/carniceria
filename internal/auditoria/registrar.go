package auditoria

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/tienda"
)

type Registrador struct {
	db *tienda.Cliente
}

func NuevoRegistrador(db *tienda.Cliente) *Registrador {
	return &Registrador{db: db}
}

func (r *Registrador) EnTx(ctx context.Context, tx *firestore.Transaction, ev Evento) error {
	if r == nil || r.db == nil {
		return nil
	}
	return EnTx(ctx, tx, r.db, ev)
}

func EnTx(ctx context.Context, tx *firestore.Transaction, db *tienda.Cliente, ev Evento) error {
	id := uuid.New()
	doc := map[string]any{
		"carniceriaId": ev.CarniceriaID.String(),
		"usuarioId":    ev.UsuarioID.String(),
		"rol":          ev.Rol,
		"accion":       ev.Accion,
		"entidad":      ev.Entidad,
		"resumen":      ev.Resumen,
		"creadoEn":     time.Now(),
	}
	if ev.SucursalID != nil {
		doc["sucursalId"] = ev.SucursalID.String()
	}
	if ev.EntidadID != nil {
		doc["entidadId"] = ev.EntidadID.String()
	}
	if ev.Anterior != nil {
		b, err := json.Marshal(ev.Anterior)
		if err != nil {
			return fmt.Errorf("auditoria serializar anterior: %w", err)
		}
		doc["anterior"] = string(b)
	}
	if ev.Nuevo != nil {
		b, err := json.Marshal(ev.Nuevo)
		if err != nil {
			return fmt.Errorf("auditoria serializar nuevo: %w", err)
		}
		doc["nuevo"] = string(b)
	}
	if err := tx.Set(db.Ref("auditoria", id.String()), doc); err != nil {
		return fmt.Errorf("auditoria insertar: %w", err)
	}
	return nil
}
