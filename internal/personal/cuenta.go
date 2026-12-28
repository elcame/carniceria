package personal

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/pc/carniceria/internal/auditoria"
	"github.com/pc/carniceria/internal/plataforma"
	"github.com/pc/carniceria/internal/tienda"
	"golang.org/x/crypto/bcrypt"
)

type cuentaReq struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *Handler) crearCuenta(w http.ResponseWriter, r *http.Request) {
	s, _ := plataforma.SesionDe(r.Context())
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "id inválido")
		return
	}
	var req cuentaReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "json inválido")
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	if !strings.Contains(email, "@") || len(req.Password) < 6 {
		plataforma.ErrorJSON(w, http.StatusBadRequest, "correo válido y clave de al menos 6 caracteres")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		plataforma.ErrorJSON(w, http.StatusInternalServerError, err.Error())
		return
	}

	nuevo := uuid.New()
	err = h.db.EnTx(r.Context(), func(ctx context.Context, tx *firestore.Transaction) error {
		persona, err := tienda.TxLeer(tx, h.db.Ref("personal", id.String()))
		if err != nil {
			return err
		}
		if persona == nil || tienda.Cadena(persona, "carniceriaId") != s.CarniceriaID.String() {
			return falloHTTP{http.StatusNotFound, "persona no encontrada"}
		}
		if tienda.UUIDPtr(persona, "usuarioId") != nil {
			return falloHTTP{http.StatusConflict, "esta persona ya tiene cuenta"}
		}
		sucursalID := tienda.UUIDPtr(persona, "sucursalId")
		if sucursalID == nil {
			return falloHTTP{http.StatusBadRequest, "asigne una sucursal antes de crear la cuenta"}
		}
		existentes, err := tienda.TxTodos(tx, h.db.Col("usuarios").Where("email", "==", email))
		if err != nil {
			return err
		}
		if len(existentes) > 0 {
			return falloHTTP{http.StatusConflict, "ese correo ya tiene cuenta"}
		}
		nombre := tienda.Cadena(persona, "nombre")
		if err := tx.Set(h.db.Ref("usuarios", nuevo.String()), map[string]any{
			"carniceriaId": s.CarniceriaID.String(),
			"email":        email,
			"passwordHash": string(hash),
			"nombre":       nombre,
			"rol":          "cajero",
			"activo":       true,
			"creadoEn":     time.Now(),
		}); err != nil {
			return err
		}
		if err := tx.Set(h.db.Ref("usuarioSucursales", tienda.ClavePar(nuevo, *sucursalID)), map[string]any{
			"usuarioId":  nuevo.String(),
			"sucursalId": sucursalID.String(),
		}); err != nil {
			return err
		}
		if err := tx.Update(h.db.Ref("personal", id.String()), []firestore.Update{
			{Path: "usuarioId", Value: nuevo.String()},
		}); err != nil {
			return err
		}
		ev := auditoria.DesdeSesion(
			s, auditoria.AccionCrear, auditoria.EntidadCajero, auditoria.IDPtr(nuevo),
			auditoria.NombreActor(s)+" creó la cuenta de "+nombre,
			nil,
			map[string]any{"email": email, "personalId": id.String()},
		)
		return h.aud.EnTx(ctx, tx, ev)
	})
	if err != nil {
		responderTx(w, err)
		return
	}
	plataforma.JSON(w, http.StatusCreated, map[string]any{"usuarioId": nuevo, "email": email})
}

func (h *Handler) escribirSyncCuenta(tx *firestore.Transaction, usuarioID *uuid.UUID, usuario map[string]any, links []*firestore.DocumentSnapshot, nombre string, sucursalID *uuid.UUID) error {
	if usuarioID == nil {
		return nil
	}
	for _, link := range links {
		if err := tx.Delete(link.Ref); err != nil {
			return err
		}
	}
	if sucursalID != nil {
		if err := tx.Set(h.db.Ref("usuarioSucursales", tienda.ClavePar(*usuarioID, *sucursalID)), map[string]any{
			"usuarioId":  usuarioID.String(),
			"sucursalId": sucursalID.String(),
		}); err != nil {
			return err
		}
	}
	if usuario == nil {
		return nil
	}
	return tx.Update(h.db.Ref("usuarios", usuarioID.String()), []firestore.Update{
		{Path: "nombre", Value: nombre},
	})
}
