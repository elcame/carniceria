import { DatePipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import {
  ETIQUETAS_ACCION,
  ETIQUETAS_ENTIDAD,
  EventoAuditoria,
  LineaStockAuditoria,
  etiquetaCampo,
  formatearValor,
} from '../../models/evento';

interface CambioCampo {
  etiqueta: string;
  antes?: string;
  despues?: string;
}

@Component({
  selector: 'app-listado-auditoria',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="listado">
      <div class="listado__cabecera">
        <h2>Registros</h2>
        <span class="listado__conteo">
          {{ eventos().length }} de {{ total() }}
        </span>
      </div>

      @if (cargando() && eventos().length === 0) {
        <p class="estado">Cargando auditoría…</p>
      } @else if (eventos().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Sin registros para estos filtros</p>
          <p>Cada alta, cambio, anulación o eliminación quedará anotada aquí.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th class="col-expandir"></th>
                <th>Cuándo</th>
                <th>Quién</th>
                <th>Sucursal</th>
                <th>Cambio</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              @for (ev of eventos(); track ev.id) {
                <tr [class.abierta]="expandidoId() === ev.id">
                  <td class="col-expandir">
                    @if (lineasDe(ev).length > 0) {
                      <button
                        type="button"
                        class="expandir"
                        (click)="alternar(ev.id)"
                        [attr.aria-expanded]="expandidoId() === ev.id"
                        [attr.aria-label]="expandidoId() === ev.id ? 'Ocultar líneas' : 'Ver líneas'"
                      >
                        {{ expandidoId() === ev.id ? '▾' : '▸' }}
                      </button>
                    }
                  </td>
                  <td class="col-fecha">
                    <span>{{ ev.creadoEn | date: 'dd/MM/yyyy' }}</span>
                    <span class="meta">{{ ev.creadoEn | date: 'HH:mm' }}</span>
                  </td>
                  <td class="col-quien">
                    <span class="actor">{{ ev.usuarioNombre }}</span>
                    <span class="rol" [class.rol--cajero]="ev.rol === 'cajero'">
                      {{ ev.rol === 'dueno' ? 'Propietario' : 'Cajero' }}
                    </span>
                  </td>
                  <td class="col-sucursal">{{ ev.sucursalNombre || '—' }}</td>
                  <td class="col-resumen">
                    <div class="resumen-fila">
                      <span class="badge" [attr.data-accion]="ev.accion">
                        {{ etiquetaAccion(ev.accion) }}
                      </span>
                      <span class="entidad">{{ etiquetaEntidad(ev.entidad) }}</span>
                    </div>
                    <p class="frase">{{ ev.resumen }}</p>
                  </td>
                  <td class="col-detalle">
                    @if (cambiosDe(ev); as cambios) {
                      @if (cambios.length > 0) {
                        <ul class="cambios">
                          @for (c of cambios; track c.etiqueta) {
                            <li>
                              <span class="cambios__clave">{{ c.etiqueta }}:</span>
                              @if (c.antes !== undefined && c.despues !== undefined) {
                                <span class="val-antes">{{ c.antes }}</span>
                                <span class="flecha" aria-hidden="true">→</span>
                                <span class="val-despues">{{ c.despues }}</span>
                              } @else if (c.despues !== undefined) {
                                <span class="val-despues">{{ c.despues }}</span>
                              } @else if (c.antes !== undefined) {
                                <span class="val-antes">{{ c.antes }}</span>
                              }
                            </li>
                          }
                        </ul>
                      } @else if (lineasDe(ev).length > 0) {
                        <button type="button" class="link" (click)="alternar(ev.id)">
                          {{ expandidoId() === ev.id ? 'Ocultar' : 'Ver' }} {{ lineasDe(ev).length }}
                          {{ lineasDe(ev).length === 1 ? 'línea' : 'líneas' }}
                        </button>
                      } @else {
                        <span class="meta">—</span>
                      }
                    }
                  </td>
                </tr>

                @if (expandidoId() === ev.id && lineasDe(ev).length > 0) {
                  <tr class="fila-lineas">
                    <td colspan="6">
                      <div class="subpanel">
                        <p class="subpanel__titulo">Movimiento de stock</p>
                        <table class="subtabla">
                          <thead>
                            <tr>
                              <th>Producto</th>
                              @if (tieneTipo(lineasDe(ev))) {
                                <th>Rol</th>
                              }
                              <th>Cantidad</th>
                              <th>Stock anterior</th>
                              <th>Stock nuevo</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (l of lineasDe(ev); track $index) {
                              <tr>
                                <td>{{ l.producto }}</td>
                                @if (tieneTipo(lineasDe(ev))) {
                                  <td>{{ l.tipo === 'insumo' ? 'Insumo' : l.tipo === 'resultado' ? 'Resultado' : l.tipo }}</td>
                                }
                                <td>{{ l.cantidad }} {{ l.unidad || '' }}</td>
                                <td class="val-antes">{{ l.stockAnterior }} {{ l.unidad || '' }}</td>
                                <td class="val-despues">{{ l.stockNuevo }} {{ l.unidad || '' }}</td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        @if (hayMas()) {
          <div class="pie">
            <button type="button" class="btn" [disabled]="cargando()" (click)="cargarMas.emit()">
              {{ cargando() ? 'Cargando…' : 'Cargar más' }}
            </button>
          </div>
        }
      }
    </div>
  `,
  styles: [
    `
      .listado {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1rem 1.05rem 1.1rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
        min-width: 0;
      }
      .listado__cabecera {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.85rem;
      }
      .listado__cabecera h2 {
        margin: 0;
        font-size: 1.2rem;
      }
      .listado__conteo {
        font-size: 0.85rem;
        color: var(--muted);
      }
      .estado {
        margin: 1rem 0;
        color: var(--muted);
      }
      .vacio {
        padding: 2rem 1.25rem;
        text-align: center;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.55);
        display: grid;
        gap: 0.45rem;
      }
      .vacio__titulo {
        margin: 0;
        font-weight: 700;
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
      th,
      td {
        vertical-align: top;
      }
      .col-expandir {
        width: 2rem;
        padding-right: 0;
      }
      .expandir {
        border: none;
        background: transparent;
        cursor: pointer;
        font-size: 1rem;
        color: var(--muted);
        padding: 0.2rem 0.35rem;
        border-radius: 6px;
      }
      .expandir:hover {
        background: rgba(26, 12, 9, 0.06);
        color: inherit;
      }
      .col-fecha,
      .col-quien {
        white-space: nowrap;
      }
      .col-fecha,
      .col-quien {
        display: flex;
        flex-direction: column;
        gap: 0.12rem;
      }
      td.col-fecha,
      td.col-quien {
        display: table-cell;
      }
      td.col-fecha span,
      td.col-quien span {
        display: block;
      }
      .actor {
        font-weight: 600;
        text-transform: capitalize;
      }
      .rol {
        font-size: 0.75rem;
        color: var(--muted);
      }
      .rol--cajero {
        color: #8b3a24;
        font-weight: 600;
      }
      .meta {
        font-size: 0.78rem;
        color: var(--muted);
      }
      .col-sucursal {
        white-space: nowrap;
        font-size: 0.9rem;
      }
      .resumen-fila {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        margin-bottom: 0.25rem;
        flex-wrap: wrap;
      }
      .badge {
        display: inline-block;
        padding: 0.12rem 0.48rem;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        background: rgba(26, 12, 9, 0.08);
        color: #2c1813;
      }
      .badge[data-accion='crear'] {
        background: rgba(47, 93, 58, 0.14);
        color: #244b2e;
      }
      .badge[data-accion='modificar'] {
        background: rgba(180, 118, 28, 0.16);
        color: #7a4b0b;
      }
      .badge[data-accion='anular'],
      .badge[data-accion='eliminar'] {
        background: rgba(139, 30, 24, 0.14);
        color: #8b1e18;
      }
      .entidad {
        font-size: 0.76rem;
        color: var(--muted);
        font-weight: 600;
      }
      .frase {
        margin: 0;
        font-size: 0.94rem;
        line-height: 1.35;
      }
      .cambios {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.2rem;
        font-size: 0.84rem;
      }
      .cambios__clave {
        color: var(--muted);
        font-weight: 600;
        margin-right: 0.25rem;
      }
      .val-antes {
        color: #7c4b42;
      }
      .flecha {
        margin: 0 0.28rem;
        color: var(--muted);
      }
      .val-despues {
        color: #1f4d2d;
        font-weight: 600;
      }
      tr.abierta td {
        border-bottom: none;
      }
      tr.fila-lineas td {
        padding-top: 0;
        background: rgba(247, 241, 232, 0.55);
      }
      .subpanel {
        padding: 0.65rem 0.85rem 0.8rem;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: #fff;
      }
      .subpanel__titulo {
        margin: 0 0 0.45rem;
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--muted);
      }
      .subtabla th,
      .subtabla td {
        padding: 0.35rem 0.5rem;
        font-size: 0.86rem;
      }
      .pie {
        display: flex;
        justify-content: center;
        margin-top: 1rem;
      }
    `,
  ],
})
export class ListadoAuditoriaComponent {
  readonly eventos = input<EventoAuditoria[]>([]);
  readonly total = input(0);
  readonly cargando = input(false);
  readonly hayMas = input(false);
  readonly cargarMas = output<void>();

  readonly expandidoId = signal<string | null>(null);

  alternar(id: string) {
    this.expandidoId.update((actual) => (actual === id ? null : id));
  }

  etiquetaAccion(accion: string): string {
    return ETIQUETAS_ACCION[accion] ?? accion;
  }

  etiquetaEntidad(entidad: string): string {
    return ETIQUETAS_ENTIDAD[entidad] ?? entidad;
  }

  lineasDe(ev: EventoAuditoria): LineaStockAuditoria[] {
    const raw = ev.nuevo?.['lineas'];
    if (!Array.isArray(raw)) return [];
    return raw as LineaStockAuditoria[];
  }

  tieneTipo(lineas: LineaStockAuditoria[]): boolean {
    return lineas.some((l) => Boolean(l.tipo));
  }

  cambiosDe(ev: EventoAuditoria): CambioCampo[] {
    const ant = ev.anterior ?? {};
    const nvo = ev.nuevo ?? {};
    const claves = new Set([...Object.keys(ant), ...Object.keys(nvo)]);
    claves.delete('lineas');

    const res: CambioCampo[] = [];
    for (const k of claves) {
      const tieneAnt = Object.prototype.hasOwnProperty.call(ant, k);
      const tieneNvo = Object.prototype.hasOwnProperty.call(nvo, k);
      if (!tieneAnt && !tieneNvo) continue;
      if (!tieneAnt && (nvo[k] === '' || nvo[k] === null || nvo[k] === undefined)) {
        continue;
      }
      res.push({
        etiqueta: etiquetaCampo(k),
        antes: tieneAnt ? formatearValor(k, ant[k]) : undefined,
        despues: tieneNvo ? formatearValor(k, nvo[k]) : undefined,
      });
    }
    return res;
  }
}
