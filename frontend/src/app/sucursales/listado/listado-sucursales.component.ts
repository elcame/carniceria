import { Component, input, output } from '@angular/core';
import { Sucursal } from '../models/sucursal';

@Component({
  selector: 'app-listado-sucursales',
  standalone: true,
  template: `
    <div class="listado" data-tour="tabla-sucursales">
      <div class="listado__cabecera">
        <h2>Locales</h2>
        <span class="listado__conteo">{{ sucursales().length }} registrados</span>
      </div>

      @if (sucursales().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Aún no hay sucursales</p>
          <p>Pulse <strong>Nueva sucursal</strong> para crear el primer local.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Dirección</th>
                <th>Impresión</th>
                <th>Nómina</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (s of sucursales(); track s.id) {
                <tr [class.inactivo]="!s.activa">
                  <td class="nombre">{{ s.nombre }}</td>
                  <td>{{ s.direccion || '—' }}</td>
                  <td>{{ etiquetaFormato(s.formatoImpresion) }}</td>
                  <td>{{ conteoPersonal(s.id) }}</td>
                  <td>
                    <span class="estado" [class.estado--activo]="s.activa" [class.estado--off]="!s.activa">
                      {{ s.activa ? 'Activa' : 'Inactiva' }}
                    </span>
                  </td>
                  <td class="acciones">
                    <button type="button" class="btn" (click)="editar.emit(s)">Editar</button>
                    <button type="button" class="btn" (click)="eliminar.emit(s)">Eliminar</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        height: 100%;
      }
      .listado {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1.15rem 1.25rem 1.2rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
        min-width: 0;
        height: 100%;
        box-sizing: border-box;
      }
      .listado__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.35rem;
        padding-bottom: 0.75rem;
        border-bottom: 1px solid var(--line);
      }
      .listado__cabecera h2 {
        margin: 0;
        font-size: 1.2rem;
      }
      .listado__conteo {
        font-size: 0.9rem;
        color: var(--muted);
      }
      .vacio {
        padding: 2.25rem 1.25rem;
        text-align: center;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.55);
        margin-top: 0.75rem;
      }
      .vacio__titulo {
        margin: 0 0 0.4rem;
        font-family: 'Fraunces', serif;
        font-size: 1.15rem;
      }
      .vacio p {
        margin: 0;
        color: var(--muted);
        font-size: 0.95rem;
        line-height: 1.4;
      }
      .tabla-wrap {
        overflow-x: auto;
        margin-top: 0.15rem;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        background: transparent;
        table-layout: fixed;
      }
      th {
        font-size: 0.78rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 600;
        border-bottom: 1px solid var(--line);
        padding: 0.85rem 0.65rem;
        text-align: left;
      }
      th:nth-child(1) {
        width: 18%;
      }
      th:nth-child(2) {
        width: 22%;
      }
      th:nth-child(3) {
        width: 14%;
      }
      th:nth-child(4) {
        width: 12%;
      }
      th:nth-child(5) {
        width: 12%;
      }
      th:nth-child(6) {
        width: 22%;
      }
      .acciones {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .acciones .btn {
        min-height: 2.1rem;
        padding: 0.3rem 0.65rem;
      }
      td {
        padding: 1rem 0.65rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.7);
        vertical-align: middle;
        font-size: 0.98rem;
        line-height: 1.35;
      }
      tbody tr:last-child td {
        border-bottom: 0;
      }
      tr.inactivo td {
        opacity: 0.62;
      }
      .nombre {
        font-weight: 600;
        font-size: 1.02rem;
      }
      .estado {
        display: inline-flex;
        padding: 0.28rem 0.65rem;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 600;
      }
      .estado--activo {
        background: rgba(47, 93, 58, 0.12);
        color: #2f5d3a;
      }
      .estado--off {
        background: rgba(107, 86, 72, 0.12);
        color: #6b5648;
      }
    `,
  ],
})
export class ListadoSucursalesComponent {
  readonly sucursales = input<Sucursal[]>([]);
  readonly personalPorSucursal = input<Record<string, number>>({});
  readonly editar = output<Sucursal>();
  readonly eliminar = output<Sucursal>();

  etiquetaFormato(formato: string): string {
    switch (formato) {
      case 'ticket58':
        return 'Ticket 58 mm';
      case 'carta':
        return 'Carta';
      default:
        return 'Ticket 80 mm';
    }
  }

  conteoPersonal(sucursalId: string): string {
    const n = this.personalPorSucursal()[sucursalId] ?? 0;
    if (n === 0) return 'Ninguno';
    if (n === 1) return '1 cajero';
    return `${n} cajeros`;
  }
}
