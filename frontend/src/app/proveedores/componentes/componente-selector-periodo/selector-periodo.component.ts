import { Component, computed, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface PeriodoSeleccionado {
  año: number;
  mes: number;
}

const MESES: { valor: number; nombre: string }[] = [
  { valor: 1, nombre: 'Enero' },
  { valor: 2, nombre: 'Febrero' },
  { valor: 3, nombre: 'Marzo' },
  { valor: 4, nombre: 'Abril' },
  { valor: 5, nombre: 'Mayo' },
  { valor: 6, nombre: 'Junio' },
  { valor: 7, nombre: 'Julio' },
  { valor: 8, nombre: 'Agosto' },
  { valor: 9, nombre: 'Septiembre' },
  { valor: 10, nombre: 'Octubre' },
  { valor: 11, nombre: 'Noviembre' },
  { valor: 12, nombre: 'Diciembre' },
];

@Component({
  selector: 'app-selector-periodo',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="periodo" role="group" aria-label="Periodo">
      <label class="campo">
        <span>Año</span>
        <select [ngModel]="anioActual()" (ngModelChange)="elegirAnio($event)" name="anio">
          @for (anio of anios(); track anio) {
            <option [ngValue]="anio">{{ anio }}</option>
          }
        </select>
      </label>
      <label class="campo">
        <span>Mes</span>
        <select [ngModel]="mes()" (ngModelChange)="elegirMes($event)" name="mes">
          @for (mes of meses; track mes.valor) {
            <option [ngValue]="mes.valor">{{ mes.nombre }}</option>
          }
        </select>
      </label>
    </div>
  `,
  styles: [
    `
      .periodo {
        display: flex;
        flex-wrap: wrap;
        gap: 0.85rem 1rem;
        margin-bottom: 1.1rem;
        padding: 0.9rem 1.05rem;
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 12px;
        box-shadow: 0 8px 22px rgba(26, 12, 9, 0.035);
      }
      .campo {
        display: grid;
        gap: 0.35rem;
        min-width: 9.5rem;
        font-size: 0.88rem;
        color: var(--muted);
      }
      .campo span {
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        font-size: 0.78rem;
        color: #5a4338;
      }
      .campo select {
        margin: 0;
        min-height: 2.65rem;
        color: var(--ink);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.55rem 0.75rem;
      }
      .campo select:focus {
        outline: none;
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(139, 30, 24, 0.12);
      }
    `,
  ],
})
export class SelectorPeriodoComponent {
  readonly meses = MESES;
  readonly año = model(new Date().getFullYear());
  readonly mes = model(new Date().getMonth() + 1);
  readonly cambio = output<PeriodoSeleccionado>();

  /** Alias ASCII: el lexer de plantillas no acepta ñ en expresiones. */
  readonly anioActual = computed(() => Number(this.año()));

  readonly anios = computed(() => {
    const actual = new Date().getFullYear();
    const lista = [actual - 2, actual - 1, actual, actual + 1, actual + 2];
    const elegido = Number(this.año());
    if (Number.isFinite(elegido) && !lista.includes(elegido)) {
      lista.push(elegido);
      lista.sort((a, b) => a - b);
    }
    return lista;
  });

  elegirAnio(valor: number) {
    const año = Number(valor);
    if (!Number.isFinite(año) || año === this.año()) return;
    this.año.set(año);
    this.cambio.emit({ año, mes: Number(this.mes()) });
  }

  elegirMes(valor: number) {
    const mes = Number(valor);
    if (!Number.isFinite(mes) || mes === this.mes()) return;
    this.mes.set(mes);
    this.cambio.emit({ año: Number(this.año()), mes });
  }
}
