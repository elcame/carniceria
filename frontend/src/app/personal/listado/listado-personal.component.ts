import { CurrencyPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { Persona } from '../models/persona';

@Component({
  selector: 'app-listado-personal',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="listado" data-tour="tabla-personal">
      <div class="listado__cabecera">
        <h2>Equipo</h2>
        <span class="listado__conteo">{{ personas().length }} personas</span>
      </div>

      @if (personas().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Aún no hay personas en nómina</p>
          <p>Cree un rol y luego agregue personas con su ganancia y día de pago.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Rol</th>
                <th>Ganancia</th>
                <th>Próximo pago</th>
                <th>Falta</th>
                <th>Mes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (p of personas(); track p.id) {
                <tr>
                  <td class="nombre">
                    {{ p.nombre }}
                    @if (p.email) {
                      <small>{{ p.email }}</small>
                    }
                  </td>
                  <td>{{ p.rolNombre }}</td>
                  <td>{{ p.ganancia | currency: 'COP':'symbol-narrow':'1.0-0' }}</td>
                  <td>
                    <div class="prox">
                      <span>{{ p.etiquetaProximo || p.proximoPago || '—' }}</span>
                      <small>
                        {{ p.proximoPago || '—' }} · {{ etiquetaFrecuencia(p) }} ·
                        {{ p.montoSugerido | currency: 'COP':'symbol-narrow':'1.0-0' }}
                      </small>
                    </div>
                  </td>
                  <td>
                    <span class="estado" [class]="'estado--' + p.estadoPago">{{ etiquetaFalta(p) }}</span>
                  </td>
                  <td>
                    <span
                      class="estado"
                      [class.estado--pagado]="p.pagadoMes"
                      [class.estado--pendiente]="!p.pagadoMes"
                    >
                      {{ p.pagadoMes ? 'Pagado' : 'Pendiente' }}
                    </span>
                  </td>
                  <td class="acciones">
                    <button
                      type="button"
                      class="btn btn--pago"
                      [class.btn--pagado]="p.pagadoMes"
                      [disabled]="p.pagadoMes"
                      (click)="pagar.emit(p)"
                    >
                      {{ p.pagadoMes ? 'Pagado' : 'Pagarle' }}
                    </button>
                    <button type="button" class="btn btn--fila" (click)="historial.emit(p)">Historial</button>
                    <button type="button" class="btn btn--fila" (click)="editar.emit(p)">Editar</button>
                    @if (!p.usuarioId) {
                      <button type="button" class="btn btn--cuenta" (click)="cuenta.emit(p)">Crear cuenta</button>
                    }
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
      .listado {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1.15rem 1.25rem 1.2rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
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
        padding: 2rem 1rem;
        text-align: center;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        margin-top: 0.75rem;
        background: rgba(247, 241, 232, 0.55);
      }
      .vacio__titulo {
        margin: 0 0 0.35rem;
        font-family: 'Fraunces', serif;
        font-size: 1.1rem;
      }
      .vacio p {
        margin: 0;
        color: var(--muted);
      }
      .tabla-wrap {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        background: transparent;
      }
      th {
        font-size: 0.75rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 600;
        border-bottom: 1px solid var(--line);
        padding: 0.8rem 0.45rem;
        text-align: left;
      }
      td {
        padding: 0.85rem 0.45rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.7);
        font-size: 0.92rem;
        vertical-align: middle;
      }
      tbody tr:last-child td {
        border-bottom: 0;
      }
      .nombre {
        font-weight: 600;
      }
      .nombre small {
        display: block;
        font-weight: 450;
        color: var(--muted);
      }
      .prox {
        display: grid;
        gap: 0.15rem;
      }
      .prox small {
        color: var(--muted);
        font-size: 0.8rem;
      }
      .estado {
        display: inline-flex;
        padding: 0.25rem 0.55rem;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 600;
        white-space: nowrap;
      }
      .estado--faltan {
        background: rgba(47, 93, 58, 0.12);
        color: #2f5d3a;
      }
      .estado--hoy {
        background: rgba(196, 92, 82, 0.16);
        color: #8b1e18;
      }
      .estado--vencido {
        background: rgba(139, 30, 24, 0.14);
        color: #8b1e18;
      }
      .estado--pagado {
        background: rgba(47, 93, 58, 0.14);
        color: #2f5d3a;
      }
      .estado--pendiente {
        background: rgba(139, 30, 24, 0.1);
        color: #8b1e18;
      }
      .acciones {
        display: flex;
        flex-wrap: wrap;
        gap: 0.55rem;
        justify-content: flex-end;
        align-items: center;
      }
      .btn--pago {
        min-height: 2.2rem;
        padding: 0.35rem 0.75rem;
        border-radius: 8px;
        font-size: 0.88rem;
        font-weight: 600;
      }
      .btn--pago:disabled,
      .btn--pagado {
        opacity: 0.7;
        cursor: not-allowed;
        background: #e8efe9;
        color: #2f5d3a;
        border-color: #c5d4c8;
      }
      .btn--fila,
      .btn--cuenta {
        min-height: 2.2rem;
        padding: 0.35rem 0.75rem;
        border-radius: 8px;
        font-size: 0.88rem;
        font-weight: 600;
      }
      .btn--fila {
        background: #fff;
        color: #5a4338;
        border-color: #cfc0b0;
      }
      .btn--fila:hover {
        border-color: #a8907c;
        background: #fffaf4;
      }
      .btn--cuenta {
        background: var(--accent);
        border-color: var(--accent);
        color: #fff7f0;
      }
      .btn--cuenta:hover {
        background: #751812;
        border-color: #751812;
      }
    `,
  ],
})
export class ListadoPersonalComponent {
  readonly personas = input<Persona[]>([]);
  readonly editar = output<Persona>();
  readonly pagar = output<Persona>();
  readonly historial = output<Persona>();
  readonly cuenta = output<Persona>();

  etiquetaFrecuencia(p: Persona): string {
    return p.frecuenciaPago === 'quincenal' ? `Quincenal · día ${p.diaPago}` : `Mensual · día ${p.diaPago}`;
  }

  etiquetaFalta(p: Persona): string {
    if (p.estadoPago === 'hoy') return 'Pagar hoy';
    if (p.estadoPago === 'vencido') {
      const n = p.diasParaPago || 0;
      return n === 1 ? 'Vencido hace 1 día' : `Vencido hace ${n} días`;
    }
    const n = p.diasParaPago || 0;
    if (n === 1) return 'Falta 1 día';
    return `Faltan ${n} días`;
  }
}
