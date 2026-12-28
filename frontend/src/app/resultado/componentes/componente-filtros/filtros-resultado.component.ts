import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PeriodoResultado, SucursalOpcion } from '../../models/resultado';

@Component({
  selector: 'app-filtros-resultado',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="filtros" (ngSubmit)="aplicar()">
      <label>
        Desde
        <input type="date" name="desde" [ngModel]="periodo().desde" (ngModelChange)="cambiar('desde', $event)" />
      </label>
      <label>
        Hasta
        <input type="date" name="hasta" [ngModel]="periodo().hasta" (ngModelChange)="cambiar('hasta', $event)" />
      </label>
      @if (sucursales().length > 0) {
        <label>
          Sucursal
          <select
            name="sucursalId"
            [ngModel]="periodo().sucursalId"
            (ngModelChange)="cambiar('sucursalId', $event)"
            aria-label="Sucursal del resultado"
          >
            <option value="">Todas</option>
            @for (s of sucursales(); track s.id) {
              <option [value]="s.id">{{ s.nombre }}</option>
            }
          </select>
        </label>
      }
      <button type="submit" class="btn primario">Ver periodo</button>
    </form>
  `,
  styles: [
    `
      .filtros {
        display: flex;
        flex-wrap: wrap;
        align-items: end;
        gap: 0.75rem 1rem;
        margin-bottom: 1.1rem;
        padding: 0.9rem 1rem;
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
      }
      label {
        display: grid;
        gap: 0.3rem;
        font-size: 0.82rem;
        font-weight: 650;
        color: var(--muted);
        letter-spacing: 0.02em;
        min-width: 10rem;
      }
      .btn {
        min-height: 2.45rem;
        padding: 0.45rem 1rem;
        border-radius: 10px;
        font-weight: 650;
      }
    `,
  ],
})
export class FiltrosResultadoComponent {
  readonly periodo = input.required<PeriodoResultado>();
  readonly sucursales = input<SucursalOpcion[]>([]);
  readonly periodoChange = output<PeriodoResultado>();
  readonly consultar = output<void>();

  cambiar(campo: keyof PeriodoResultado, valor: string) {
    this.periodoChange.emit({ ...this.periodo(), [campo]: valor });
  }

  aplicar() {
    this.consultar.emit();
  }
}
