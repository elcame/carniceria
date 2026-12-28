import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../../../nucleo/api.service';
import { PagoPersonal, Persona } from '../../models/persona';

@Component({
  selector: 'app-confirmacion-eliminar-pago',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="modal-fondo" (click)="cancelar()" role="presentation">
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-eliminar-pago"
        (click)="$event.stopPropagation()"
      >
        <header class="modal__cabecera">
          <h2 id="titulo-eliminar-pago">Eliminar pago</h2>
          <button type="button" class="cerrar" (click)="cancelar()" aria-label="Cerrar" [disabled]="eliminando()">
            ×
          </button>
        </header>

        <p class="mensaje">
          ¿Eliminar el pago de
          <strong>{{ pago().monto | currency: 'COP':'symbol-narrow':'1.0-0' }}</strong>
          de {{ pago().periodoEtiqueta || pago().fechaPago }} a {{ persona().nombre }}?
        </p>

        @if (error()) {
          <p class="aviso-error" role="alert">{{ error() }}</p>
        }

        <div class="acciones">
          <button type="button" class="btn" (click)="cancelar()" [disabled]="eliminando()">Cancelar</button>
          <button type="button" class="btn primario" (click)="eliminar()" [disabled]="eliminando()">
            {{ eliminando() ? 'Eliminando…' : 'Eliminar' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        display: grid;
        place-items: center;
        padding: 1rem;
        z-index: 60;
      }
      .modal {
        width: min(420px, 100%);
        background: var(--paper);
        border-radius: 16px;
        padding: 1.15rem 1.25rem 1.3rem;
        display: grid;
        gap: 1rem;
        border: 1px solid var(--line);
        box-shadow: 0 28px 56px rgba(26, 12, 9, 0.28);
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .modal__cabecera h2 {
        margin: 0;
        font-size: 1.3rem;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.55rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
      }
      .cerrar:disabled {
        cursor: wait;
      }
      .mensaje {
        margin: 0;
        color: var(--ink);
        font-size: 1rem;
        line-height: 1.45;
      }
      .aviso-error {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-weight: 600;
        font-size: 0.92rem;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.55rem;
      }
      .acciones .btn {
        min-height: 2.65rem;
        padding: 0.65rem 1.05rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .btn:disabled {
        opacity: 0.65;
      }
    `,
  ],
})
export class ConfirmacionEliminarPagoComponent {
  private readonly api = inject(ApiService);
  readonly persona = input.required<Persona>();
  readonly pago = input.required<PagoPersonal>();
  readonly cancelado = output<void>();
  readonly eliminado = output<void>();

  error = signal('');
  eliminando = signal(false);

  cancelar() {
    if (this.eliminando()) return;
    this.cancelado.emit();
  }

  eliminar() {
    if (this.eliminando()) return;
    this.error.set('');
    this.eliminando.set(true);
    this.api.delete(`/api/personal/pagos/${this.pago().id}`).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.eliminado.emit();
      },
      error: (e) => {
        this.eliminando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo eliminar el pago.');
      },
    });
  }
}
