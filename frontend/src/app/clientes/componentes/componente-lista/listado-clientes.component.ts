import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, HostListener, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Cliente } from '../../models/cliente';

type Columna = 'nombre' | 'telefono' | 'documento' | 'debe';

@Component({
  selector: 'app-listado-clientes',
  standalone: true,
  imports: [DecimalPipe, FormsModule, NgTemplateOutlet],
  template: `
    <div class="listado" [class.listado--deuda]="soloDeuda()">
      <div class="listado__cabecera">
        <h2>{{ titulo() }}</h2>
        <span class="listado__conteo">
          {{ filtradas().length }} de {{ base().length }}
          @if (hayFiltro()) {
            <button type="button" class="limpiar" (click)="limpiar()">Limpiar</button>
          }
        </span>
      </div>

      @if (clientes().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">No hay clientes</p>
          <p>Registre uno con <strong>Nuevo cliente</strong>.</p>
        </div>
      } @else if (filtradas().length === 0) {
        <div class="vacio">
          @if (soloDeuda() && !hayFiltro()) {
            <p class="vacio__titulo">Nadie está debiendo</p>
            <p>Las cuentas al día no salen en esta lista.</p>
          } @else {
            <p class="vacio__titulo">Nadie coincide</p>
            <p>Cambie el filtro o pulse <strong>Limpiar</strong>.</p>
          }
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th class="th-filtro" [attr.aria-sort]="ariaOrden('nombre')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'nombre'" (click)="ordenar('nombre')" aria-label="Ordenar por nombre">
                      Nombre
                      @if (ordenCol() === 'nombre') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button type="button" class="filtro-btn" [class.filtro-btn--activo]="qNombre()" [attr.aria-expanded]="filtroAbierto() === 'nombre'" aria-label="Filtrar nombre" (click)="alternarFiltro('nombre', $event)">
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'nombre') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar nombre" (click)="$event.stopPropagation()">
                      <input type="search" placeholder="Nombre" [ngModel]="qNombre()" (ngModelChange)="qNombre.set($event)" aria-label="Buscar por nombre" autofocus />
                    </div>
                  }
                </th>
                <th class="th-filtro" [attr.aria-sort]="ariaOrden('telefono')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'telefono'" (click)="ordenar('telefono')" aria-label="Ordenar por teléfono">
                      Teléfono
                      @if (ordenCol() === 'telefono') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button type="button" class="filtro-btn" [class.filtro-btn--activo]="qTelefono()" [attr.aria-expanded]="filtroAbierto() === 'telefono'" aria-label="Filtrar teléfono" (click)="alternarFiltro('telefono', $event)">
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'telefono') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar teléfono" (click)="$event.stopPropagation()">
                      <input type="search" placeholder="Teléfono" [ngModel]="qTelefono()" (ngModelChange)="qTelefono.set($event)" aria-label="Buscar por teléfono" autofocus />
                    </div>
                  }
                </th>
                <th class="th-filtro" [attr.aria-sort]="ariaOrden('documento')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'documento'" (click)="ordenar('documento')" aria-label="Ordenar por documento">
                      Documento
                      @if (ordenCol() === 'documento') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button type="button" class="filtro-btn" [class.filtro-btn--activo]="qDocumento()" [attr.aria-expanded]="filtroAbierto() === 'documento'" aria-label="Filtrar documento" (click)="alternarFiltro('documento', $event)">
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'documento') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar documento" (click)="$event.stopPropagation()">
                      <input type="search" placeholder="Documento" [ngModel]="qDocumento()" (ngModelChange)="qDocumento.set($event)" aria-label="Buscar por documento" autofocus />
                    </div>
                  }
                </th>
                <th class="num th-filtro" [attr.aria-sort]="ariaOrden('debe')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'debe'" (click)="ordenar('debe')" aria-label="Ordenar por lo que debe">
                      Debe
                      @if (ordenCol() === 'debe') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button type="button" class="filtro-btn" [class.filtro-btn--activo]="qDebe()" [attr.aria-expanded]="filtroAbierto() === 'debe'" aria-label="Filtrar lo que debe" (click)="alternarFiltro('debe', $event)">
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'debe') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar deuda" (click)="$event.stopPropagation()">
                      <input type="search" inputmode="numeric" placeholder="Empieza por…" [ngModel]="qDebe()" (ngModelChange)="qDebe.set($event)" aria-label="Buscar por el valor de la deuda" autofocus />
                    </div>
                  }
                </th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (c of filtradas(); track c.id) {
                <tr [class.seleccionado]="c.id === seleccionadoId()">
                  <td class="nombre">{{ c.nombre }}</td>
                  <td>{{ c.telefono || '—' }}</td>
                  <td>{{ c.documento || '—' }}</td>
                  <td class="num" [class.debe]="numero(c.saldo) > 0">
                    {{ numero(c.saldo) > 0 ? (c.saldo | number: '1.0-0') : '—' }}
                  </td>
                  <td class="acciones">
                    @if (numero(c.saldo) > 0) {
                      <button type="button" class="btn-fila btn-fila--pago" (click)="abonar.emit(c)">Abonar</button>
                    }
                    <button type="button" class="btn-fila" [attr.aria-pressed]="c.id === seleccionadoId()" (click)="ver.emit(c)">
                      {{ c.id === seleccionadoId() ? 'Viendo compras' : 'Ver compras' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
            @if (soloDeuda()) {
              <tfoot>
                <tr>
                  <td colspan="3" class="totales-label">Total por cobrar</td>
                  <td class="num debe">{{ totalDeuda() | number: '1.0-0' }}</td>
                  <td></td>
                </tr>
              </tfoot>
            }
          </table>
        </div>
      }
    </div>
    <ng-template #iconoFiltro>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path
          fill="currentColor"
          d="M1.6 2.4h12.8a.7.7 0 0 1 .54 1.14L9.6 9.1V13a.7.7 0 0 1-.36.61l-2.2 1.15A.7.7 0 0 1 6 14.15V9.1L1.06 3.54A.7.7 0 0 1 1.6 2.4z"
        />
      </svg>
    </ng-template>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .listado {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1.15rem 1.25rem 1.2rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
        min-width: 0;
      }
      .listado--deuda {
        border-color: rgba(139, 30, 24, 0.28);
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
      .listado--deuda h2 {
        color: #8b1e18;
      }
      .listado__conteo {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        font-size: 0.9rem;
        color: var(--muted);
      }
      .limpiar {
        border: 0;
        background: none;
        color: #8b1e18;
        font: inherit;
        font-weight: 650;
        cursor: pointer;
        padding: 0;
      }
      .vacio {
        padding: 1.4rem 1rem;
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
        overflow: visible;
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
        font-weight: 650;
      }
      .debe {
        color: #8b1e18;
        font-weight: 700;
      }
      tr.seleccionado td {
        background: rgba(139, 30, 24, 0.06);
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.4rem;
        white-space: nowrap;
      }
      .btn-fila {
        display: inline-flex;
        align-items: center;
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
      }
      .btn-fila.btn-fila--pago {
        border-color: var(--accent);
        background: var(--accent);
        color: #fff7f0;
      }
      .btn-fila.btn-fila--pago:hover {
        border-color: #751812;
        background: #751812;
        color: #fff7f0;
      }
      .btn-fila:focus-visible,
      .orden:focus-visible,
      .filtro-btn:focus-visible,
      .limpiar:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
      .th-filtro {
        position: relative;
        overflow: visible;
      }
      .th-fila {
        display: inline-flex;
        align-items: center;
        gap: 0.28rem;
      }
      th.num .th-fila {
        justify-content: flex-end;
        width: 100%;
      }
      .orden {
        display: inline-flex;
        align-items: center;
        gap: 0.2rem;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: inherit;
        font-weight: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        cursor: pointer;
      }
      .orden:hover,
      .orden--activo {
        color: #8b1e18;
      }
      .orden__flecha {
        font-size: 0.72rem;
        line-height: 1;
      }
      .filtro-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1.45rem;
        height: 1.45rem;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: #a8907c;
        cursor: pointer;
      }
      .filtro-btn svg {
        width: 0.82rem;
        height: 0.82rem;
      }
      .filtro-btn:hover,
      .filtro-btn[aria-expanded='true'] {
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
      }
      .filtro-btn--activo {
        background: #8b1e18;
        color: #fff7f0;
      }
      .filtro-pop {
        position: absolute;
        z-index: 8;
        top: calc(100% - 0.15rem);
        left: 0.4rem;
        min-width: 11rem;
        padding: 0.6rem;
        background: #fffaf4;
        border: 1px solid var(--line);
        border-radius: 12px;
        box-shadow: 0 14px 32px rgba(26, 12, 9, 0.16);
      }
      th.num .filtro-pop {
        left: auto;
        right: 0.4rem;
      }
      .filtro-pop input {
        width: 100%;
        box-sizing: border-box;
        font: inherit;
        font-size: 0.9rem;
      }
      tfoot td {
        border-top: 1px solid var(--line);
        border-bottom: 0;
        padding-top: 0.85rem;
        background: rgba(139, 30, 24, 0.04);
      }
      .totales-label {
        text-align: right;
        color: var(--muted);
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
    `,
  ],
})
export class ListadoClientesComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly clientes = input<Cliente[]>([]);
  readonly titulo = input('Clientes');
  readonly soloDeuda = input(false);
  readonly seleccionadoId = input<string | null>(null);
  readonly ver = output<Cliente>();
  readonly abonar = output<Cliente>();

  readonly qNombre = signal('');
  readonly qTelefono = signal('');
  readonly qDocumento = signal('');
  readonly qDebe = signal('');
  readonly filtroAbierto = signal('');
  readonly ordenCol = signal<Columna | ''>('');
  readonly ordenDir = signal<'asc' | 'desc'>('asc');

  constructor() {
    effect(() => {
      if (this.soloDeuda() && !this.ordenCol()) {
        this.ordenCol.set('debe');
        this.ordenDir.set('desc');
      }
    });
  }

  readonly base = computed(() => {
    const lista = this.clientes() ?? [];
    return this.soloDeuda() ? lista.filter((c) => this.numero(c.saldo) > 0) : lista;
  });

  readonly filtradas = computed(() => {
    const lista = this.base().filter((c) => this.coincide(c));
    const col = this.ordenCol();
    if (!col) return lista;
    const dir = this.ordenDir() === 'asc' ? 1 : -1;
    return [...lista].sort((a, b) => dir * this.comparar(a, b, col));
  });

  @HostListener('document:click', ['$event'])
  cerrarFiltroFuera(ev: MouseEvent) {
    if (!this.filtroAbierto()) return;
    const destino = ev.target as Node | null;
    if (destino && this.host.nativeElement.contains(destino)) {
      const el = destino instanceof Element ? destino : destino.parentElement;
      if (el?.closest('.filtro-pop, .filtro-btn')) return;
    }
    this.filtroAbierto.set('');
  }

  @HostListener('document:keydown.escape')
  cerrarFiltroTecla() {
    this.filtroAbierto.set('');
  }

  alternarFiltro(id: string, ev: Event) {
    ev.stopPropagation();
    this.filtroAbierto.update((actual) => (actual === id ? '' : id));
  }

  ordenar(col: Columna) {
    if (this.ordenCol() !== col) {
      this.ordenCol.set(col);
      this.ordenDir.set(col === 'debe' ? 'desc' : 'asc');
      return;
    }
    this.ordenDir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
  }

  ariaOrden(col: Columna) {
    if (this.ordenCol() !== col) return 'none';
    return this.ordenDir() === 'asc' ? 'ascending' : 'descending';
  }

  hayFiltro() {
    return [this.qNombre(), this.qTelefono(), this.qDocumento(), this.qDebe()].some((v) => v.trim() !== '');
  }

  limpiar() {
    this.qNombre.set('');
    this.qTelefono.set('');
    this.qDocumento.set('');
    this.qDebe.set('');
  }

  numero(valor: string | number | null | undefined) {
    const n = Number(valor ?? 0);
    return Number.isFinite(n) ? n : 0;
  }

  totalDeuda() {
    return this.filtradas().reduce((suma, c) => suma + this.numero(c.saldo), 0);
  }

  private coincide(c: Cliente) {
    const nombre = this.qNombre().trim().toLowerCase();
    if (nombre && !c.nombre.toLowerCase().includes(nombre)) return false;
    const telefono = this.qTelefono().trim().toLowerCase();
    if (telefono && !(c.telefono ?? '').toLowerCase().includes(telefono)) return false;
    const documento = this.qDocumento().trim().toLowerCase();
    if (documento && !(c.documento ?? '').toLowerCase().includes(documento)) return false;
    return this.empiezaNumero(this.qDebe(), this.numero(c.saldo));
  }

  private comparar(a: Cliente, b: Cliente, col: Columna) {
    if (col === 'debe') return this.numero(a.saldo) - this.numero(b.saldo);
    const texto = (c: Cliente) => {
      if (col === 'telefono') return c.telefono ?? '';
      if (col === 'documento') return c.documento ?? '';
      return c.nombre;
    };
    return texto(a).localeCompare(texto(b), 'es', { sensitivity: 'base' });
  }

  private empiezaNumero(consulta: string, valor: number) {
    const q = consulta.trim().replace(/[.\s]/g, '');
    if (!q) return true;
    const entero = String(Math.round(valor));
    return entero.startsWith(q) || String(valor).startsWith(q);
  }
}
