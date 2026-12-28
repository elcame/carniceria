package tienda

import (
	"context"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type Cliente struct {
	FS *firestore.Client
}

func Abrir(ctx context.Context, proyecto, base string) (*Cliente, error) {
	fs, err := firestore.NewClientWithDatabase(ctx, proyecto, base)
	if err != nil {
		return nil, err
	}
	return &Cliente{FS: fs}, nil
}

func (c *Cliente) Cerrar() error {
	return c.FS.Close()
}

func (c *Cliente) Col(nombre string) *firestore.CollectionRef {
	return c.FS.Collection(nombre)
}

func (c *Cliente) Ref(col, id string) *firestore.DocumentRef {
	return c.FS.Collection(col).Doc(id)
}

func (c *Cliente) EnTx(ctx context.Context, fn func(context.Context, *firestore.Transaction) error) error {
	return c.FS.RunTransaction(ctx, fn)
}

func NoExiste(err error) bool {
	return status.Code(err) == codes.NotFound
}

func (c *Cliente) Leer(ctx context.Context, col, id string) (map[string]any, error) {
	doc, err := c.Ref(col, id).Get(ctx)
	if NoExiste(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return doc.Data(), nil
}

func (c *Cliente) Donde(ctx context.Context, col, campo string, valor any) ([]*firestore.DocumentSnapshot, error) {
	return Todos(ctx, c.Col(col).Where(campo, "==", valor))
}

func TxLeer(tx *firestore.Transaction, ref *firestore.DocumentRef) (map[string]any, error) {
	doc, err := tx.Get(ref)
	if NoExiste(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return doc.Data(), nil
}

func Todos(ctx context.Context, q firestore.Query) ([]*firestore.DocumentSnapshot, error) {
	iter := q.Documents(ctx)
	defer iter.Stop()
	var out []*firestore.DocumentSnapshot
	for {
		doc, err := iter.Next()
		if err == iterator.Done {
			return out, nil
		}
		if err != nil {
			return nil, err
		}
		out = append(out, doc)
	}
}

func TxTodos(tx *firestore.Transaction, q firestore.Query) ([]*firestore.DocumentSnapshot, error) {
	iter := tx.Documents(q)
	defer iter.Stop()
	var out []*firestore.DocumentSnapshot
	for {
		doc, err := iter.Next()
		if err == iterator.Done {
			return out, nil
		}
		if err != nil {
			return nil, err
		}
		out = append(out, doc)
	}
}

func Datos(doc *firestore.DocumentSnapshot) map[string]any {
	if doc == nil || !doc.Exists() {
		return nil
	}
	return doc.Data()
}

func Cadena(m map[string]any, k string) string {
	if m == nil {
		return ""
	}
	s, _ := m[k].(string)
	return s
}

func Bool(m map[string]any, k string) bool {
	if m == nil {
		return false
	}
	b, _ := m[k].(bool)
	return b
}

func Entero(m map[string]any, k string) int {
	return int(Entero64(m, k))
}

func Entero64(m map[string]any, k string) int64 {
	if m == nil {
		return 0
	}
	switch v := m[k].(type) {
	case int64:
		return v
	case int:
		return int64(v)
	case float64:
		return int64(v)
	default:
		return 0
	}
}

func ID(doc *firestore.DocumentSnapshot) uuid.UUID {
	if doc == nil {
		return uuid.Nil
	}
	id, err := uuid.Parse(doc.Ref.ID)
	if err != nil {
		return uuid.Nil
	}
	return id
}

func UUID(m map[string]any, k string) uuid.UUID {
	id, err := uuid.Parse(Cadena(m, k))
	if err != nil {
		return uuid.Nil
	}
	return id
}

func UUIDPtr(m map[string]any, k string) *uuid.UUID {
	id := UUID(m, k)
	if id == uuid.Nil {
		return nil
	}
	return &id
}

func Dinero(m map[string]any, k string) decimal.Decimal {
	d, err := decimal.NewFromString(Cadena(m, k))
	if err != nil {
		return decimal.Zero
	}
	return d
}

func Texto(d decimal.Decimal) string {
	return d.String()
}

func Fecha(m map[string]any, k string) time.Time {
	if m == nil {
		return time.Time{}
	}
	switch v := m[k].(type) {
	case time.Time:
		return v
	default:
		return time.Time{}
	}
}

func Dia(m map[string]any, k string) string {
	if s := Cadena(m, k); len(s) >= 10 {
		return s[:10]
	}
	t := Fecha(m, k)
	if t.IsZero() {
		return ""
	}
	return t.In(time.Local).Format("2006-01-02")
}

func RFC3339(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	return t.Format(time.RFC3339)
}

func ClavePar(a, b uuid.UUID) string {
	return a.String() + "_" + b.String()
}

func Mapas(v any) []map[string]any {
	raw, ok := v.([]any)
	if !ok {
		return nil
	}
	out := make([]map[string]any, 0, len(raw))
	for _, item := range raw {
		if m, ok := item.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}
