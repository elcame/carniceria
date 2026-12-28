import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MedioPago, PagoDraft } from '../../models/venta';

const MEDIOS: { value: MedioPago; label: string }[] = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'nequi', label: 'Nequi' },
  { value: 'transferencia', label: 'Transferencia' },
];

@Component({
  selector: 'app-pagos-venta',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <div class="pagos" data-testid="pagos-venta">
      <div class="resumen">
        <div>
          <span class="resumen__etiqueta">Total</span>
          <strong>{{ total() | number: '1.0-0' }}</strong>
        </div>
        <div>
          <span class="resumen__etiqueta">Al cobrar</span>
          <strong>{{ total() | number: '1.0-0' }}</strong>
        </div>
        <div>
          <span class="resumen__etiqueta">Saldo</span>
          <strong>0</strong>
        </div>
      </div>

      <label class="campo" data-testid="venta-medio">
        <span>Medio de pago</span>
        <select [ngModel]="medio()" (ngModelChange)="onMedio($event)" name="medioPago">
          @for (m of medios; track m.value) {
            <option [value]="m.value">{{ m.label }}</option>
          }
        </select>
      </label>

      <p class="ayuda">
        <strong>Cobrar e imprimir</strong> registra el pago completo con este medio.
        Use <strong>Crédito</strong> solo si el cliente queda debiendo.
      </p>
    </div>
  `,
  styles: [
    `
      .pagos {
        display: grid;
        gap: 0.85rem;
      }
      .resumen {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.55rem;
        padding: 0.75rem 0.85rem;
        border: 1px solid rgba(217, 203, 189, 0.85);
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.45);
      }
      .resumen > div {
        display: grid;
        gap: 0.2rem;
      }
      .resumen__etiqueta {
        font-size: 0.72rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 650;
      }
      .resumen strong {
        font-variant-numeric: tabular-nums;
        font-size: 1.05rem;
      }
      .campo {
        display: grid;
        gap: 0.3rem;
        font-size: 0.88rem;
        min-width: 0;
        max-width: 16rem;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo select {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        background: #fff;
        min-height: 2.65rem;
        width: 100%;
        box-sizing: border-box;
      }
      .ayuda {
        margin: 0;
        color: var(--muted);
        font-size: 0.88rem;
        line-height: 1.35;
      }
    `,
  ],
})
export class PagosVentaComponent {
  readonly pagos = input<PagoDraft[]>([]);
  readonly total = input(0);
  readonly pagosChange = output<PagoDraft[]>();

  readonly medios = MEDIOS;
  readonly error = signal('');
  readonly medio = signal<MedioPago>('efectivo');

  readonly pagado = computed(() => Math.max(0, this.total()));
  readonly saldo = computed(() => 0);

  constructor() {
    effect(() => {
      const total = this.total();
      const actual = this.pagos();
      const medioActual = (actual[0]?.medio as MedioPago) || this.medio();
      this.medio.set(medioActual);
      if (total > 0) {
        const esperado: PagoDraft[] = [{ medio: medioActual, monto: total }];
        const igual =
          actual.length === 1 &&
          actual[0].medio === esperado[0].medio &&
          Number(actual[0].monto) === Number(esperado[0].monto);
        if (!igual) this.pagosChange.emit(esperado);
      } else if (actual.length) {
        this.pagosChange.emit([]);
      }
      this.error.set('');
    });
  }

  onMedio(medio: MedioPago) {
    this.medio.set(medio);
    const total = this.total();
    if (total > 0) {
      this.pagosChange.emit([{ medio, monto: total }]);
    }
  }
}
