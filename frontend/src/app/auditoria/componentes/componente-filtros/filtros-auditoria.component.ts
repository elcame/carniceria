import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ENTIDADES_AUDITORIA,
  FiltrosAuditoria,
  UsuarioFiltro,
} from '../../models/evento';

@Component({
  selector: 'app-filtros-auditoria',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="filtros" role="search" aria-label="Filtros de auditoría">
      <label class="campo">
        <span>Desde</span>
        <input
          type="date"
          [ngModel]="filtros().desde"
          (ngModelChange)="actualizar('desde', $event)"
          name="desde"
        />
      </label>

      <label class="campo">
        <span>Hasta</span>
        <input
          type="date"
          [ngModel]="filtros().hasta"
          (ngModelChange)="actualizar('hasta', $event)"
          name="hasta"
        />
      </label>

      <label class="campo">
        <span>Usuario</span>
        <select
          [ngModel]="filtros().usuario"
          (ngModelChange)="actualizar('usuario', $event)"
          name="usuario"
        >
          <option value="">Todos</option>
          @for (u of usuarios(); track u.id) {
            <option [value]="u.id">{{ u.nombre }} ({{ u.rol === 'dueno' ? 'Propietario' : 'Cajero' }})</option>
          }
        </select>
      </label>

      <label class="campo">
        <span>Tipo</span>
        <select
          [ngModel]="filtros().entidad"
          (ngModelChange)="actualizar('entidad', $event)"
          name="entidad"
        >
          <option value="">Todos</option>
          @for (e of entidades; track e.valor) {
            <option [value]="e.valor">{{ e.etiqueta }}</option>
          }
        </select>
      </label>

      @if (tieneFiltros()) {
        <button type="button" class="btn limpiar" (click)="limpiar.emit()">Limpiar</button>
      }
    </div>
  `,
  styles: [
    `
      .filtros {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 0.75rem;
        margin-bottom: 1rem;
        padding: 0.85rem 1rem;
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
      }
      .campo {
        display: grid;
        gap: 0.25rem;
        min-width: 155px;
        flex: 1 1 160px;
      }
      .campo span {
        font-size: 0.76rem;
        font-weight: 650;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--muted);
      }
      .campo input,
      .campo select {
        min-height: 2.3rem;
        padding: 0.38rem 0.6rem;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: #fff;
        font: inherit;
        font-size: 0.92rem;
      }
      .limpiar {
        min-height: 2.3rem;
        padding: 0.38rem 0.85rem;
        font-size: 0.88rem;
      }
    `,
  ],
})
export class FiltrosAuditoriaComponent {
  readonly usuarios = input<UsuarioFiltro[]>([]);
  readonly filtros = input.required<FiltrosAuditoria>();
  readonly cambio = output<FiltrosAuditoria>();
  readonly limpiar = output<void>();

  readonly entidades = ENTIDADES_AUDITORIA;

  actualizar<K extends keyof FiltrosAuditoria>(clave: K, valor: FiltrosAuditoria[K]) {
    this.cambio.emit({ ...this.filtros(), [clave]: valor });
  }

  tieneFiltros(): boolean {
    const f = this.filtros();
    return Boolean(f.desde || f.hasta || f.usuario || f.entidad);
  }
}
