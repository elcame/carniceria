import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { Existencia, UsoProducto } from '../../models/producto';

@Component({
  selector: 'app-formulario-precio',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="modal-fondo" (click)="onFondoClick($event)" role="presentation">
      <form
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-editar-precio"
        data-testid="form-editar-precio"
        (ngSubmit)="guardar()"
        (click)="$event.stopPropagation()"
      >
        <header class="modal__cabecera">
          <div class="modal__titulo">
            <h2 id="titulo-editar-precio">Editar precio</h2>
            <p>
              {{ producto().nombre }}
              <span class="codigo">#{{ producto().numero }}</span>
            </p>
          </div>
          <button type="button" class="cerrar" (click)="cerrar.emit()" aria-label="Cerrar">×</button>
        </header>

        <div class="cuerpo">
          <label class="campo">
            <span>Precio de venta</span>
            <input
              type="number"
              step="1"
              min="0"
              [(ngModel)]="precioVenta"
              name="precioVenta"
              required
              data-testid="editar-precio"
            />
          </label>
          <div class="usos" role="radiogroup" aria-label="Uso del producto">
            <label class="uso">
              <input type="radio" name="uso" value="terminado" [(ngModel)]="uso" />
              Producto terminado
            </label>
            <label class="uso">
              <input type="radio" name="uso" value="preparacion" [(ngModel)]="uso" />
              Puede tener preparación
            </label>
          </div>
          @if (error()) {
            <p class="aviso-error" role="alert">{{ error() }}</p>
          }
        </div>

        <div class="acciones">
          <button class="btn" type="button" (click)="cerrar.emit()" [disabled]="guardando()">
            Cancelar
          </button>
          <button class="btn primario" type="submit" [disabled]="guardando()">
            {{ guardando() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [
    `
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        z-index: 40;
        overflow: auto;
      }
      .modal {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: min(26rem, calc(100vw - 1.5rem));
        max-height: min(96vh, 520px);
        overflow: hidden;
        background: var(--paper);
        border-radius: 12px;
        padding: 0;
        display: flex;
        flex-direction: column;
        border: 1px solid var(--line);
        box-shadow: 0 22px 48px rgba(26, 12, 9, 0.26);
      }
      .modal__cabecera {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.7rem 0.9rem;
        border-bottom: 1px solid var(--line);
        flex-shrink: 0;
      }
      .modal__titulo h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 650;
      }
      .modal__titulo p {
        margin: 0.2rem 0 0;
        font-size: 0.82rem;
        color: var(--muted);
      }
      .codigo {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.78rem;
        letter-spacing: 0.02em;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.4rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
        padding: 0.1rem 0.3rem;
      }
      .cuerpo {
        padding: 0.75rem 0.9rem;
        display: grid;
        gap: 0.55rem;
        overflow: auto;
      }
      .campo {
        display: grid;
        gap: 0.2rem;
        font-size: 0.82rem;
        color: var(--muted);
        margin: 0;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo input {
        margin: 0;
        min-height: 2.15rem;
        padding: 0.35rem 0.5rem;
        font-size: 0.9rem;
      }
      .usos {
        display: grid;
        gap: 0.35rem;
      }
      .uso {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        font-size: 0.88rem;
        font-weight: 600;
        color: #5a4338;
      }
      .uso input {
        accent-color: #8b1e18;
      }
      .aviso-error {
        margin: 0;
        padding: 0.45rem 0.6rem;
        border-radius: 8px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.82rem;
        font-weight: 600;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.45rem;
        padding: 0.65rem 0.9rem;
        border-top: 1px solid var(--line);
        flex-shrink: 0;
        background: rgba(247, 241, 232, 0.55);
      }
      .acciones .btn {
        min-height: 2.25rem;
        padding: 0.4rem 0.95rem;
        font-size: 0.9rem;
        font-weight: 600;
      }
      .btn:disabled {
        opacity: 0.65;
        cursor: wait;
      }
      @media (max-width: 860px) {
        .modal {
          position: relative;
          top: auto;
          left: auto;
          transform: none;
          width: 100%;
          max-width: 22rem;
          margin: 0.75rem auto;
        }
        .modal-fondo {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          padding: 0.75rem;
        }
      }
    `,
  ],
})
export class FormularioPrecioComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly producto = input.required<Existencia>();
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  precioVenta: number | null | '' = 0;
  uso: UsoProducto = 'terminado';
  readonly error = signal('');
  readonly guardando = signal(false);

  ngOnInit() {
    const p = Number(this.producto().precioVenta);
    this.precioVenta = Number.isFinite(p) ? p : 0;
    this.uso = this.producto().uso === 'preparacion' ? 'preparacion' : 'terminado';
  }

  onFondoClick(ev: MouseEvent) {
    if (ev.target === ev.currentTarget) this.cerrar.emit();
  }

  guardar() {
    if (this.guardando()) return;
    this.error.set('');
    if (this.precioVenta == null || this.precioVenta === '') {
      this.error.set('El precio debe ser un número mayor o igual a 0');
      return;
    }
    const precio = Number(this.precioVenta);
    if (!Number.isFinite(precio) || precio < 0) {
      this.error.set('El precio debe ser un número mayor o igual a 0');
      return;
    }
    const e = this.producto();
    this.guardando.set(true);
    this.api
      .put(`/api/productos/${e.productoId}`, {
        nombre: e.nombre,
        categoria: e.categoria,
        unidad: e.unidad,
        precioVenta: String(precio),
        uso: this.uso,
        activo: true,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.guardado.emit();
        },
        error: (err) => {
          this.guardando.set(false);
          const msg = err?.error?.error;
          this.error.set(
            typeof msg === 'string' && msg.trim() ? msg : 'No se pudo actualizar el precio',
          );
        },
      });
  }
}
