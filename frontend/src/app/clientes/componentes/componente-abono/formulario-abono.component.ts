import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { Cliente } from '../../models/cliente';

@Component({
  selector: 'app-formulario-abono',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <form class="form" (ngSubmit)="guardar()">
      <p class="resumen">
        <strong>{{ cliente().nombre }}</strong>
        @if (consecutivo()) {
          · ticket #{{ consecutivo() }}
        }
        debe <strong>{{ saldo() | number: '1.0-0' }}</strong>.
        @if (consecutivo()) {
          Este abono queda solo en esa compra. Si no cubre el saldo, lo que sobre sigue debiendo ahí.
        } @else {
          Este abono se reparte entre las compras que debe, de la más antigua a la más nueva. Si paga todo, quedan saldadas.
        }
      </p>
      <label>
        Abono
        <input
          type="number"
          min="1"
          step="1"
          name="monto"
          [max]="saldo()"
          [(ngModel)]="monto"
          required
        />
      </label>
      <label>
        Cómo paga
        <select name="medio" [(ngModel)]="medio">
          <option value="efectivo">Efectivo</option>
          <option value="nequi">Nequi</option>
          <option value="transferencia">Transferencia</option>
        </select>
      </label>
      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      <div class="acciones">
        <button type="button" class="btn" (click)="cerrado.emit()" [disabled]="guardando()">Cancelar</button>
        <button type="submit" class="btn primario" [disabled]="guardando()">
          {{ guardando() ? 'Abonando…' : 'Registrar abono' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .form {
        display: grid;
        gap: 0.75rem;
      }
      .resumen {
        margin: 0;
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
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.55rem;
      }
    `,
  ],
})
export class FormularioAbonoComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly cliente = input.required<Cliente>();
  readonly saldo = input.required<number>();
  readonly ventaId = input<string | null>(null);
  readonly consecutivo = input<number | null>(null);
  readonly cerrado = output<void>();
  readonly pagado = output<void>();

  monto = 0;
  medio = 'efectivo';
  guardando = signal(false);
  error = signal('');

  ngOnInit() {
    this.monto = Math.round(this.saldo());
  }

  guardar() {
    this.error.set('');
    const tope = this.saldo();
    if (!Number.isFinite(this.monto) || this.monto <= 0) {
      this.error.set('Escriba un abono mayor a 0.');
      return;
    }
    if (this.monto > tope) {
      this.error.set('El abono no puede superar lo que debe.');
      return;
    }
    this.guardando.set(true);
    const body: { monto: string; medio: string; ventaId?: string } = {
      monto: String(this.monto),
      medio: this.medio,
    };
    if (this.ventaId()) body.ventaId = this.ventaId()!;
    this.api.post(`/api/clientes/${this.cliente().id}/abonos`, body).subscribe({
      next: () => {
        this.guardando.set(false);
        this.pagado.emit();
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo registrar el abono');
      },
    });
  }
}
