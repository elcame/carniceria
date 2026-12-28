import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { CATEGORIAS_GASTO, Gasto } from '../../models/resultado';

@Component({
  selector: 'app-formulario-gasto',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="form" (ngSubmit)="guardar()">
      <label>
        Categoría
        <select [(ngModel)]="categoria" name="categoria">
          @for (c of categorias; track c.id) {
            <option [value]="c.id">{{ c.etiqueta }}</option>
          }
        </select>
      </label>
      <label>
        Monto
        <input type="number" min="0" step="1" [(ngModel)]="monto" name="monto" required />
      </label>
      @if (categoria === 'nomina') {
        <label>
          Empleado
          <input [(ngModel)]="nombreEmpleado" name="nombreEmpleado" />
        </label>
      }
      <label>
        Nota
        <input [(ngModel)]="nota" name="nota" />
      </label>
      <label>
        Fecha
        <input type="date" [(ngModel)]="fecha" name="fecha" required />
      </label>
      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      <div class="acciones">
        <button type="submit" class="btn primario" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar gasto' }}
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
      }
    `,
  ],
})
export class FormularioGastoComponent {
  private readonly api = inject(ApiService);
  readonly creado = output<Gasto>();
  readonly categorias = CATEGORIAS_GASTO;

  categoria = 'luz';
  monto = 0;
  nota = '';
  nombreEmpleado = '';
  fecha = fechaHoy();
  guardando = signal(false);
  error = signal('');

  guardar() {
    this.error.set('');
    if (!Number.isFinite(this.monto) || this.monto < 0) {
      this.error.set('Escriba un monto válido.');
      return;
    }
    if (this.categoria === 'nomina' && !this.nombreEmpleado.trim()) {
      this.error.set('Escriba el nombre del empleado.');
      return;
    }
    if (!this.fecha) {
      this.error.set('Elija la fecha del gasto.');
      return;
    }
    this.guardando.set(true);
    this.api
      .post<Gasto>('/api/gastos', {
        categoria: this.categoria,
        monto: String(this.monto),
        nota: this.nota.trim(),
        nombreEmpleado: this.categoria === 'nomina' ? this.nombreEmpleado.trim() : '',
        fecha: this.fecha,
      })
      .subscribe({
        next: (g) => {
          this.guardando.set(false);
          this.creado.emit(g);
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(e?.error?.error ?? 'No se pudo guardar el gasto');
        },
      });
  }
}

function fechaHoy() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}
