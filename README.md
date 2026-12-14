# Carnicería

API en Go y frontend en Angular para administrar inventario, preparación con merma, ventas, clientes, gastos e impresión local de tickets.

## Requisitos

- Go 1.22+
- Node 20+
- PostgreSQL 16 (o `docker compose up -d`)

## Arranque

PostgreSQL 16 debe estar instalado y en ejecución.

```powershell
# Crear usuario y base (use la contraseña del superusuario postgres)
.\scripts\crear-base.ps1 -PostgresPassword "SU_CLAVE_POSTGRES"

# API
go run ./cmd/carniceria
# o: .\bin\carniceria.exe

# Frontend (otra terminal)
cd frontend
npm start
```

También puede usar `docker compose up -d` si tiene Docker.

- App: http://localhost:4200
- API: http://localhost:8080

En el computador del local, compile el frontend (`cd frontend && npm run build`) y deje la API sirviendo el build; así la impresión usa las impresoras de ese Windows.
