import { Component, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../../nucleo/api.service';
import { Sucursal } from '../models/sucursal';

@Component({
  selector: 'app-confirmacion-eliminar-sucursal',
  standalone: true,
  template: `
    <div class="modal-fondo" (click)="cancelar()" role="presentation">
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-eliminar-sucursal"
        (click)="$event.stopPropagation()"
      >
        <header>
          <h2 id="titulo-eliminar-sucursal">Eliminar sucursal</h2>
          <button type="button" class="cerrar" (click)="cancelar()" aria-label="Cerrar" [disabled]="eliminando()">
            ×
          </button>
        </header>
        <p>
          ¿Eliminar <strong>{{ sucursal().nombre }}</strong>? Solo se puede quitar si todavía no tiene ventas,
          inventario ni nómina.
        </p>
        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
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
        width: min(440px, 100%);
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 16px;
        padding: 1.15rem 1.25rem 1.3rem;
        display: grid;
        gap: 1rem;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      h2 {
        margin: 0;
        font-size: 1.3rem;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.55rem;
        cursor: pointer;
        color: var(--muted);
      }
      p {
        margin: 0;
        line-height: 1.4;
      }
      .aviso {
        color: #8b1e18;
        font-weight: 600;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.6rem;
      }
    `,
  ],
})
export class ConfirmacionEliminarSucursalComponent {
  private readonly api = inject(ApiService);
  readonly sucursal = input.required<Sucursal>();
  readonly cerrar = output<void>();
  readonly eliminada = output<string>();
  error = signal('');
  eliminando = signal(false);

  cancelar() {
    if (!this.eliminando()) this.cerrar.emit();
  }

  eliminar() {
    if (this.eliminando()) return;
    this.error.set('');
    this.eliminando.set(true);
    this.api.delete<{ sucursalActiva: string }>(`/api/sucursales/${this.sucursal().id}`).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.eliminada.emit(this.sucursal().id);
      },
      error: (e) => {
        this.eliminando.set(false);
        const msg = e?.error?.error;
        this.error.set(typeof msg === 'string' && msg.trim() ? msg : 'No se pudo eliminar la sucursal.');
      },
    });
  }
}
