package plataforma

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

func ConectarDB(ctx context.Context, url string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, fmt.Errorf("conectar postgres: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping postgres: %w", err)
	}
	return pool, nil
}

func Migrar(ctx context.Context, pool *pgxpool.Pool, carpeta string) error {
	_, err := pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS schema_migrations (
			nombre TEXT PRIMARY KEY,
			aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now()
		)`)
	if err != nil {
		return err
	}

	entradas, err := os.ReadDir(carpeta)
	if err != nil {
		return err
	}
	var archivos []string
	for _, e := range entradas {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".sql") {
			archivos = append(archivos, e.Name())
		}
	}
	sort.Strings(archivos)

	for _, nombre := range archivos {
		var existe bool
		if err := pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE nombre=$1)`, nombre).Scan(&existe); err != nil {
			return err
		}
		if existe {
			continue
		}
		contenido, err := os.ReadFile(filepath.Join(carpeta, nombre))
		if err != nil {
			return err
		}
		tx, err := pool.Begin(ctx)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, string(contenido)); err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("migracion %s: %w", nombre, err)
		}
		if _, err := tx.Exec(ctx, `INSERT INTO schema_migrations(nombre) VALUES($1)`, nombre); err != nil {
			_ = tx.Rollback(ctx)
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
	}
	return nil
}
