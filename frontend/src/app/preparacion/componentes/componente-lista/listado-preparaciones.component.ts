import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { Preparacion } from '../../models/preparacion';

@Component({
  selector: 'app-listado-preparaciones',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="listado">
      <div class="listado__cabecera">
        <h2>Recientes</h2>
        <span class="listado__conteo">{{ preparaciones().length }} preparaciones</span>
      </div>

      @if (preparaciones().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Aún no hay preparaciones</p>
          <p>Registre molida, relajada u otra con <strong>Nueva preparación</strong>.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Entra</th>
                <th>Resultado</th>
                <th class="num">Sale</th>
                <th class="num">Diferencia</th>
                <th>Cuándo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (p of preparaciones(); track p.id) {
                <tr>
                  <td class="nombre">{{ p.insumoNombre || '—' }}</td>
                  <td>{{ p.productoNombre || '—' }}</td>
                  <td class="num">{{ p.pesoResultado | number: '1.0-1' }} kg</td>
                  <td class="num">
                    {{ p.mermaKg | number: '1.0-1' }} kg
                    <span class="meta">{{ mermaPct(p) }}% merma</span>
                  </td>
                  <td class="cuando">{{ cuando(p.creadaEn) }}</td>
                  <td class="acciones-fila">
                    <button type="button" class="btn-fila" (click)="editar.emit(p)">Editar</button>
                    <button type="button" class="btn-fila" (click)="eliminar.emit(p)">Eliminar</button>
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
        margin-bottom: 0.85rem;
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
      th.num,
      td.num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .nombre {
        font-weight: 600;
      }
      .meta {
        display: block;
        margin-top: 0.15rem;
        color: var(--muted);
        font-size: 0.78rem;
        font-weight: 650;
      }
      .cuando {
        color: var(--muted);
        white-space: nowrap;
      }
      .acciones-fila {
        display: flex;
        gap: 0.4rem;
        justify-content: flex-end;
        white-space: nowrap;
      }
      .btn-fila {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2rem;
        padding: 0.28rem 0.7rem;
        border-radius: 8px;
        border: 1px solid #cfc0b0;
        background: #fff;
        color: #5a4338;
        font: inherit;
        font-size: 0.82rem;
        font-weight: 650;
        cursor: pointer;
      }
      .btn-fila:hover {
        border-color: #a8907c;
        background: #fffaf4;
        color: var(--ink);
      }
      .btn-fila:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
    `,
  ],
})
export class ListadoPreparacionesComponent {
  readonly preparaciones = input<Preparacion[]>([]);
  readonly editar = output<Preparacion>();
  readonly eliminar = output<Preparacion>();

  mermaPct(p: Preparacion): string {
    const sale = Number(p.pesoResultado);
    const merma = Number(p.mermaKg);
    const entra = sale + merma;
    if (!Number.isFinite(entra) || entra <= 0) return '0';
    const pct = (merma / entra) * 100;
    const redondo = Math.round(pct * 10) / 10;
    return Number.isInteger(redondo) ? String(redondo) : redondo.toFixed(1);
  }

  cuando(valor: string): string {
    if (!valor) return '—';
    return valor.replace('T', ' ').slice(0, 16);
  }
}
