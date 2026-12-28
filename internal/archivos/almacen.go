package archivos

import (
	"context"
	"fmt"
	"io"

	"cloud.google.com/go/storage"
)

type Almacen struct {
	cliente *storage.Client
	bucket  string
}

func Abrir(ctx context.Context, bucket string) (*Almacen, error) {
	cliente, err := storage.NewClient(ctx)
	if err != nil {
		return nil, err
	}
	return &Almacen{cliente: cliente, bucket: bucket}, nil
}

func (a *Almacen) Cerrar() error {
	return a.cliente.Close()
}

func (a *Almacen) Guardar(ctx context.Context, ruta, tipo string, cuerpo io.Reader) error {
	w := a.cliente.Bucket(a.bucket).Object(ruta).NewWriter(ctx)
	w.ContentType = tipo
	if _, err := io.Copy(w, cuerpo); err != nil {
		_ = w.Close()
		return err
	}
	return w.Close()
}

func (a *Almacen) Abrir(ctx context.Context, ruta string) (io.ReadCloser, error) {
	return a.cliente.Bucket(a.bucket).Object(ruta).NewReader(ctx)
}

func (a *Almacen) Borrar(ctx context.Context, ruta string) error {
	if ruta == "" {
		return nil
	}
	err := a.cliente.Bucket(a.bucket).Object(ruta).Delete(ctx)
	if err == storage.ErrObjectNotExist {
		return nil
	}
	if err != nil {
		return fmt.Errorf("borrar archivo: %w", err)
	}
	return nil
}
