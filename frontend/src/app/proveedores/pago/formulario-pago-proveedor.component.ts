import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MetodoPago } from '../../metodos-pago/models/metodo-pago';
import { ApiService } from '../../nucleo/api.service';
import { Proveedor } from '../models/proveedor';

function fechaLocal() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

@Component({
  selector: 'app-formulario-pago-proveedor',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  template: `
    <form class="pago" (ngSubmit)="guardar()">
      <p>
        {{ proveedor().nombre }} tiene un saldo de
        <strong>{{ saldo() | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</strong>.
        El pago se aplica primero a la compra pendiente más antigua.
      </p>
      <label>
        Monto
        <input type="number" min="1" step="1" name="monto" [(ngModel)]="monto" required />
      </label>
      <label>
        Método de pago
        <select name="metodo" [(ngModel)]="metodoPagoId" required>
          <option value="">Elija un método</option>
          @for (m of metodos(); track m.id) {
            <option [value]="m.id">{{ m.nombre }}</option>
          }
        </select>
      </label>
      <label>
        Fecha del pago
        <input type="date" name="fecha" [(ngModel)]="fecha" required />
      </label>
      @if (error()) {
        <p class="aviso" role="alert">{{ error() }}</p>
      }
      <div class="acciones">
        <button type="button" class="btn" (click)="cerrado.emit()" [disabled]="guardando()">Cancelar</button>
        <button type="submit" class="btn primario" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Registrar pago' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .pago {
        display: grid;
        gap: 0.75rem;
      }
      p {
        margin: 0;
        line-height: 1.45;
      }
      label {
        display: grid;
        gap: 0.3rem;
        font-weight: 600;
      }
      input,
      select {
        font: inherit;
        min-height: 2.55rem;
        padding: 0.45rem 0.75rem;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        background: #fff;
        color: var(--ink);
      }
      select {
        appearance: none;
        background-image: linear-gradient(45deg, transparent 50%, #8b1e18 50%),
          linear-gradient(135deg, #8b1e18 50%, transparent 50%);
        background-position:
          calc(100% - 16px) 50%,
          calc(100% - 11px) 50%;
        background-size:
          5px 5px,
          5px 5px;
        background-repeat: no-repeat;
        padding-right: 1.9rem;
      }
      input:focus,
      select:focus {
        outline: none;
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.2);
      }
      .aviso {
        margin: 0;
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
export class FormularioPagoProveedorComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly proveedor = input.required<Proveedor>();
  readonly cerrado = output<void>();
  readonly pagado = output<void>();

  metodos = signal<MetodoPago[]>([]);
  error = signal('');
  guardando = signal(false);
  monto: number | null = null;
  metodoPagoId = '';
  fecha = fechaLocal();

  ngOnInit() {
    this.monto = this.saldo();
    this.api.get<MetodoPago[]>('/api/metodos-pago?activos=1').subscribe({
      next: (lista) => this.metodos.set(lista ?? []),
      error: () => this.error.set('No se pudieron cargar los métodos de pago'),
    });
  }

  saldo() {
    return Number(this.proveedor().saldo ?? 0);
  }

  guardar() {
    this.error.set('');
    const monto = Number(this.monto);
    if (!Number.isFinite(monto) || monto <= 0) {
      this.error.set('El monto debe ser mayor que cero');
      return;
    }
    if (!this.metodoPagoId) {
      this.error.set('Elija el método de pago');
      return;
    }
    this.guardando.set(true);
    this.api
      .post(`/api/proveedores/${this.proveedor().id}/pagos`, {
        monto: String(monto),
        metodoPagoId: this.metodoPagoId,
        fecha: this.fecha,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.pagado.emit();
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(e.error?.error ?? 'No se pudo registrar el pago');
        },
      });
  }
}
