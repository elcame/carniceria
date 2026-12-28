import { DecimalPipe, NgTemplateOutlet, PercentPipe } from '@angular/common';
import { Component, ElementRef, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Existencia } from '../../models/producto';

@Component({
  selector: 'app-listado-existencias',
  standalone: true,
  imports: [DecimalPipe, PercentPipe, FormsModule, NgTemplateOutlet],
  template: `
    <div class="listado">
      <div class="listado__cabecera">
        <h2>Existencias</h2>
        <span class="listado__conteo">
          {{ filtradas().length }} de {{ (existencias() ?? []).length }} productos
          @if (hayFiltro()) {
            <button type="button" class="limpiar" (click)="limpiar()">Limpiar</button>
          }
        </span>
      </div>

      @if ((existencias() ?? []).length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Sin productos en esta sucursal</p>
          <p>Cree un producto con <strong>Nuevo producto</strong> o espere a que se activen existencias.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table data-tour="tabla-existencias">
            <thead>
              <tr>
                <th class="th-filtro" [attr.aria-sort]="ariaOrden('nombre')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'nombre'" (click)="ordenar('nombre')" aria-label="Ordenar por producto">
                      Producto
                      @if (ordenCol() === 'nombre') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button
                      type="button"
                      class="filtro-btn"
                      [class.filtro-btn--activo]="qNombre()"
                      [attr.aria-expanded]="filtroAbierto() === 'nombre'"
                      aria-label="Filtrar producto"
                      (click)="alternarFiltro('nombre', $event)"
                    >
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'nombre') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar producto" (click)="$event.stopPropagation()">
                      <input
                        type="search"
                        placeholder="Nombre o número"
                        [ngModel]="qNombre()"
                        (ngModelChange)="qNombre.set($event)"
                        aria-label="Buscar por nombre o número"
                        autofocus
                      />
                    </div>
                  }
                </th>
                <th class="th-filtro" [attr.aria-sort]="ariaOrden('cat')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'cat'" (click)="ordenar('cat')" aria-label="Ordenar por categoría">
                      Cat.
                      @if (ordenCol() === 'cat') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button
                      type="button"
                      class="filtro-btn"
                      [class.filtro-btn--activo]="qCategoria() || qUso()"
                      [attr.aria-expanded]="filtroAbierto() === 'cat'"
                      aria-label="Filtrar categoría y uso"
                      (click)="alternarFiltro('cat', $event)"
                    >
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'cat') {
                    <div class="filtro-pop" role="dialog" aria-label="Filtrar categoría y uso" (click)="$event.stopPropagation()">
                      <select [ngModel]="qCategoria()" (ngModelChange)="qCategoria.set($event)" aria-label="Categoría">
                        <option value="">Todas las categorías</option>
                        <option value="res">Res</option>
                        <option value="cerdo">Cerdo</option>
                        <option value="pollo">Pollo</option>
                        <option value="embutido">Embutido</option>
                        <option value="preparado">Preparado</option>
                        <option value="otro">Otro</option>
                      </select>
                      <select [ngModel]="qUso()" (ngModelChange)="qUso.set($event)" aria-label="Uso">
                        <option value="">Terminado y preparación</option>
                        <option value="terminado">Terminado</option>
                        <option value="preparacion">Preparación</option>
                      </select>
                    </div>
                  }
                </th>
                <th class="num th-filtro" [attr.aria-sort]="ariaOrden('stock')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'stock'" (click)="ordenar('stock')" aria-label="Ordenar por stock">
                      Stock
                      @if (ordenCol() === 'stock') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button
                      type="button"
                      class="filtro-btn"
                      [class.filtro-btn--activo]="qStock()"
                      [attr.aria-expanded]="filtroAbierto() === 'stock'"
                      aria-label="Filtrar stock"
                      (click)="alternarFiltro('stock', $event)"
                    >
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'stock') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar stock" (click)="$event.stopPropagation()">
                      <input type="search" placeholder="Ej. 200" [ngModel]="qStock()" (ngModelChange)="qStock.set($event)" aria-label="Buscar stock" autofocus />
                    </div>
                  }
                </th>
                <th class="num th-filtro" [attr.aria-sort]="ariaOrden('precio')">
                  <span class="th-fila">
                    <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'precio'" (click)="ordenar('precio')" aria-label="Ordenar por precio">
                      Precio
                      @if (ordenCol() === 'precio') {
                        <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                      }
                    </button>
                    <button
                      type="button"
                      class="filtro-btn"
                      [class.filtro-btn--activo]="qPrecio()"
                      [attr.aria-expanded]="filtroAbierto() === 'precio'"
                      aria-label="Filtrar precio"
                      (click)="alternarFiltro('precio', $event)"
                    >
                      <ng-container *ngTemplateOutlet="iconoFiltro" />
                    </button>
                  </span>
                  @if (filtroAbierto() === 'precio') {
                    <div class="filtro-pop" role="dialog" aria-label="Buscar precio" (click)="$event.stopPropagation()">
                      <input type="search" placeholder="Ej. 15000" [ngModel]="qPrecio()" (ngModelChange)="qPrecio.set($event)" aria-label="Buscar precio" autofocus />
                    </div>
                  }
                </th>
                @if (esDueno()) {
                  <th class="num th-filtro" [attr.aria-sort]="ariaOrden('costo')">
                    <span class="th-fila">
                      <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'costo'" (click)="ordenar('costo')" aria-label="Ordenar por costo">
                        Costo
                        @if (ordenCol() === 'costo') {
                          <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                        }
                      </button>
                      <button
                        type="button"
                        class="filtro-btn"
                        [class.filtro-btn--activo]="qCosto()"
                        [attr.aria-expanded]="filtroAbierto() === 'costo'"
                        aria-label="Filtrar costo"
                        (click)="alternarFiltro('costo', $event)"
                      >
                        <ng-container *ngTemplateOutlet="iconoFiltro" />
                      </button>
                    </span>
                    @if (filtroAbierto() === 'costo') {
                      <div class="filtro-pop" role="dialog" aria-label="Buscar costo" (click)="$event.stopPropagation()">
                        <input type="search" placeholder="Ej. 10000" [ngModel]="qCosto()" (ngModelChange)="qCosto.set($event)" aria-label="Buscar costo" autofocus />
                      </div>
                    }
                  </th>
                  <th class="num th-filtro" [attr.aria-sort]="ariaOrden('margen')">
                    <span class="th-fila">
                      <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'margen'" (click)="ordenar('margen')" aria-label="Ordenar por margen">
                        Margen
                        @if (ordenCol() === 'margen') {
                          <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                        }
                      </button>
                      <button
                        type="button"
                        class="filtro-btn"
                        [class.filtro-btn--activo]="qMargen()"
                        [attr.aria-expanded]="filtroAbierto() === 'margen'"
                        aria-label="Filtrar margen"
                        (click)="alternarFiltro('margen', $event)"
                      >
                        <ng-container *ngTemplateOutlet="iconoFiltro" />
                      </button>
                    </span>
                    @if (filtroAbierto() === 'margen') {
                      <div class="filtro-pop" role="dialog" aria-label="Buscar margen" (click)="$event.stopPropagation()">
                        <input type="search" placeholder="Ej. 5000" [ngModel]="qMargen()" (ngModelChange)="qMargen.set($event)" aria-label="Buscar margen" autofocus />
                      </div>
                    }
                  </th>
                  <th class="num th-filtro" [attr.aria-sort]="ariaOrden('valor')">
                    <span class="th-fila">
                      <button type="button" class="orden" [class.orden--activo]="ordenCol() === 'valor'" (click)="ordenar('valor')" aria-label="Ordenar por valor de inventario">
                        Valor inventario
                        @if (ordenCol() === 'valor') {
                          <span class="orden__flecha" aria-hidden="true">{{ ordenDir() === 'asc' ? '↑' : '↓' }}</span>
                        }
                      </button>
                      <button
                        type="button"
                        class="filtro-btn"
                        [class.filtro-btn--activo]="qValor()"
                        [attr.aria-expanded]="filtroAbierto() === 'valor'"
                        aria-label="Filtrar valor de inventario"
                        (click)="alternarFiltro('valor', $event)"
                      >
                        <ng-container *ngTemplateOutlet="iconoFiltro" />
                      </button>
                    </span>
                    @if (filtroAbierto() === 'valor') {
                      <div class="filtro-pop" role="dialog" aria-label="Buscar valor de inventario" (click)="$event.stopPropagation()">
                        <input type="search" placeholder="Compra o venta" [ngModel]="qValor()" (ngModelChange)="qValor.set($event)" aria-label="Buscar valor" autofocus />
                      </div>
                    }
                  </th>
                }
                <th class="acciones-th">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @if (filtradas().length === 0) {
                <tr>
                  <td [attr.colspan]="esDueno() ? 8 : 5" class="sin-resultado">Ningún producto coincide.</td>
                </tr>
              }
              @for (e of filtradas(); track e.productoId) {
                <tr>
                  <td>
                    <div class="nombre-celda">
                      <span class="nombre">{{ e.nombre }}</span>
                      <span class="codigo">#{{ e.numero }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="marcas">
                      <span class="categoria">{{ e.categoria }}</span>
                      <span class="uso" [class.uso--preparacion]="e.uso === 'preparacion'">
                        {{ etiquetaUso(e.uso) }}
                      </span>
                    </div>
                  </td>
                  <td class="num stock">
                    <span class="stock__cant">{{ e.cantidad }}</span>
                    <span class="stock__unidad">{{ e.unidad }}</span>
                  </td>
                  <td class="num dinero">{{ e.precioVenta | number: '1.0-0' }}</td>
                  @if (esDueno()) {
                    <td class="num dinero">{{ e.costoPromedio | number: '1.0-0' }}</td>
                    <td class="num">
                      <div class="celda-doble">
                        <span
                          [class.margen--ok]="margenUnitario(e) > 0"
                          [class.margen--malo]="margenUnitario(e) < 0"
                        >
                          {{ margenUnitario(e) | number: '1.0-0' }}
                        </span>
                        <span class="meta">{{ margenPct(e) | percent: '1.0-0' }}</span>
                      </div>
                    </td>
                    <td class="num">
                      <div class="celda-doble">
                        <span>
                          <span class="etiqueta">Compra</span>
                          {{ valorCompra(e) | number: '1.0-0' }}
                        </span>
                        <span>
                          <span class="etiqueta">Venta</span>
                          {{ valorVenta(e) | number: '1.0-0' }}
                        </span>
                      </div>
                    </td>
                  }
                  <td class="acciones-fila">
                    @if (esDueno()) {
                    <button
                      type="button"
                      class="btn-fila"
                      data-testid="btn-editar-fila"
                      (click)="editar.emit(e)"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      class="btn-fila"
                      data-testid="btn-eliminar-fila"
                      (click)="eliminar.emit(e)"
                    >
                      Eliminar
                    </button>
                    <button
                      type="button"
                      class="btn-fila btn-fila--primario"
                      data-testid="btn-ingresar-fila"
                      data-tour="btn-ingresar-fila"
                      (click)="ingresar.emit(e)"
                    >
                      Ingresar
                    </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
            @if (esDueno()) {
              <tfoot>
                <tr>
                  <td [attr.colspan]="esDueno() ? 6 : 3" class="totales-label">Total inventario</td>
                  <td class="num">
                    <div class="celda-doble totales-valores">
                      <span>
                        <span class="etiqueta">Compra</span>
                        {{ totalCompra() | number: '1.0-0' }}
                      </span>
                      <span>
                        <span class="etiqueta">Venta</span>
                        {{ totalVenta() | number: '1.0-0' }}
                      </span>
                    </div>
                  </td>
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
        font-family: 'Fraunces', serif;
        font-size: 1.25rem;
        font-weight: 500;
      }
      .listado__conteo {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        font-size: 0.85rem;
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
      .th-filtro {
        position: relative;
        overflow: visible;
      }
      .th-fila {
        display: inline-flex;
        align-items: center;
        gap: 0.28rem;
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
      .orden:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 2px;
        border-radius: 4px;
      }
      .orden__flecha {
        font-size: 0.72rem;
        line-height: 1;
      }
      th.num .th-fila {
        justify-content: flex-end;
        width: 100%;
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
      .filtro-btn--activo:hover,
      .filtro-btn--activo[aria-expanded='true'] {
        background: #751812;
        color: #fff7f0;
      }
      .filtro-btn:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 2px;
      }
      .filtro-pop {
        position: absolute;
        z-index: 8;
        top: calc(100% - 0.15rem);
        left: 0.4rem;
        min-width: 12.5rem;
        display: grid;
        gap: 0.4rem;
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
      .filtro-pop input,
      .filtro-pop select {
        width: 100%;
        box-sizing: border-box;
        font: inherit;
        font-size: 0.9rem;
        border: 1px solid #d5c4b4;
        border-radius: 8px;
        padding: 0.45rem 0.55rem;
        background: #fff;
        color: var(--ink);
        min-height: 2.2rem;
      }
      .sin-resultado {
        text-align: center;
        color: var(--muted);
        padding: 1.25rem 0.5rem;
      }
      .vacio {
        padding: 2rem 1.25rem;
        text-align: center;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.55);
        display: grid;
        gap: 0.55rem;
        justify-items: center;
      }
      .vacio__titulo {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.1rem;
      }
      .vacio p {
        margin: 0;
        color: var(--muted);
        font-size: 0.95rem;
        max-width: 28rem;
      }
      .tabla-wrap {
        overflow: visible;
        margin: 0 -0.15rem;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        background: transparent;
      }
      th {
        font-size: 0.72rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 650;
        border-bottom: 1px solid var(--line);
        padding: 0.55rem 0.55rem;
        text-align: left;
        white-space: nowrap;
      }
      th.num,
      td.num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      th.acciones-th {
        text-align: right;
      }
      td {
        padding: 0.85rem 0.55rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.65);
        vertical-align: middle;
      }
      tbody tr {
        transition: background-color 0.12s ease;
      }
      tbody tr:hover td {
        background: rgba(139, 30, 24, 0.035);
      }
      tbody tr:last-child td {
        border-bottom-color: transparent;
      }
      .nombre-celda {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-width: 7.5rem;
      }
      .nombre {
        font-weight: 650;
        letter-spacing: -0.01em;
        text-transform: capitalize;
      }
      .codigo {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.75rem;
        color: var(--muted);
        letter-spacing: 0.02em;
        font-weight: 500;
      }
      .marcas {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3rem;
      }
      .categoria,
      .uso {
        display: inline-block;
        padding: 0.18rem 0.5rem;
        border-radius: 6px;
        border: 1px solid rgba(217, 203, 189, 0.95);
        background: rgba(247, 241, 232, 0.85);
        color: #5a4338;
        font-size: 0.8rem;
        font-weight: 600;
        white-space: nowrap;
      }
      .categoria {
        text-transform: lowercase;
      }
      .uso--preparacion {
        color: #8b1e18;
        border-color: rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
      }
      .stock {
        white-space: nowrap;
      }
      .stock__cant {
        font-weight: 650;
      }
      .stock__unidad {
        margin-left: 0.28rem;
        color: var(--muted);
        font-size: 0.82rem;
        font-weight: 500;
      }
      .dinero {
        font-weight: 600;
      }
      .celda-doble {
        display: flex;
        flex-direction: column;
        gap: 0.18rem;
        white-space: nowrap;
        font-size: 0.9rem;
        align-items: flex-end;
      }
      .meta {
        font-size: 0.78rem;
        color: var(--muted);
      }
      .etiqueta {
        display: inline-block;
        min-width: 2.8rem;
        margin-right: 0.35rem;
        font-size: 0.68rem;
        font-weight: 650;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--muted);
      }
      .margen--ok {
        color: #2f5d3a;
        font-weight: 650;
      }
      .margen--malo {
        color: #8b1e18;
        font-weight: 650;
      }
      tfoot td {
        border-top: 1px solid var(--line);
        border-bottom: 0;
        padding-top: 0.95rem;
        padding-bottom: 0.35rem;
        background: rgba(247, 241, 232, 0.45);
      }
      .totales-label {
        text-align: right;
        color: var(--muted);
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .totales-valores {
        font-weight: 700;
      }
      .acciones-fila {
        display: flex;
        flex-wrap: nowrap;
        gap: 0.45rem;
        justify-content: flex-end;
        align-items: center;
        min-width: 16.5rem;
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
        letter-spacing: -0.01em;
        cursor: pointer;
        white-space: nowrap;
        transition:
          border-color 0.12s ease,
          background-color 0.12s ease,
          color 0.12s ease,
          box-shadow 0.12s ease;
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
      .btn-fila--primario {
        border-color: var(--accent);
        background: var(--accent);
        color: #fff7f0;
        box-shadow: 0 1px 0 rgba(26, 12, 9, 0.12);
      }
      .btn-fila--primario:hover {
        border-color: #751812;
        background: #751812;
        color: #fff7f0;
      }
      @media (max-width: 720px) {
        .acciones-fila {
          flex-wrap: wrap;
          min-width: 0;
        }
      }
    `,
  ],
})
export class ListadoExistenciasComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly existencias = input<Existencia[]>();
  readonly esDueno = input(false);
  readonly ingresar = output<Existencia>();
  readonly editar = output<Existencia>();
  readonly eliminar = output<Existencia>();

  readonly qNombre = signal('');
  readonly qCategoria = signal('');
  readonly qUso = signal('');
  readonly qStock = signal('');
  readonly qPrecio = signal('');
  readonly qCosto = signal('');
  readonly qMargen = signal('');
  readonly qValor = signal('');
  readonly filtroAbierto = signal('');
  readonly ordenCol = signal<'' | 'nombre' | 'cat' | 'stock' | 'precio' | 'costo' | 'margen' | 'valor'>('');
  readonly ordenDir = signal<'asc' | 'desc'>('asc');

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

  ordenar(col: 'nombre' | 'cat' | 'stock' | 'precio' | 'costo' | 'margen' | 'valor') {
    if (this.ordenCol() !== col) {
      this.ordenCol.set(col);
      this.ordenDir.set(col === 'nombre' || col === 'cat' ? 'asc' : 'desc');
      return;
    }
    this.ordenDir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
  }

  ariaOrden(col: 'nombre' | 'cat' | 'stock' | 'precio' | 'costo' | 'margen' | 'valor') {
    if (this.ordenCol() !== col) return 'none';
    return this.ordenDir() === 'asc' ? 'ascending' : 'descending';
  }

  readonly filtradas = computed(() => {
    const lista = (this.existencias() ?? []).filter((e) => this.coincide(e));
    const col = this.ordenCol();
    if (!col) return lista;
    const dir = this.ordenDir() === 'asc' ? 1 : -1;
    return [...lista].sort((a, b) => dir * this.comparar(a, b, col));
  });

  hayFiltro(): boolean {
    return [
      this.qNombre(),
      this.qCategoria(),
      this.qUso(),
      this.qStock(),
      this.qPrecio(),
      this.qCosto(),
      this.qMargen(),
      this.qValor(),
    ].some((v) => v.trim() !== '');
  }

  limpiar() {
    this.qNombre.set('');
    this.qCategoria.set('');
    this.qUso.set('');
    this.qStock.set('');
    this.qPrecio.set('');
    this.qCosto.set('');
    this.qMargen.set('');
    this.qValor.set('');
  }

  etiquetaUso(uso: string | undefined): string {
    return uso === 'preparacion' ? 'Preparación' : 'Terminado';
  }

  private n(v: string | number | null | undefined): number {
    const x = typeof v === 'number' ? v : Number(v ?? 0);
    return Number.isFinite(x) ? x : 0;
  }

  margenUnitario(e: Existencia): number {
    return this.n(e.precioVenta) - this.n(e.costoPromedio);
  }

  /** Margen sobre precio de venta (0..1). Si precio es 0, 0. */
  margenPct(e: Existencia): number {
    const precio = this.n(e.precioVenta);
    if (precio <= 0) return 0;
    return this.margenUnitario(e) / precio;
  }

  valorCompra(e: Existencia): number {
    return this.n(e.cantidad) * this.n(e.costoPromedio);
  }

  valorVenta(e: Existencia): number {
    return this.n(e.cantidad) * this.n(e.precioVenta);
  }

  totalCompra(): number {
    return this.filtradas().reduce((acc, e) => acc + this.valorCompra(e), 0);
  }

  totalVenta(): number {
    return this.filtradas().reduce((acc, e) => acc + this.valorVenta(e), 0);
  }

  private comparar(
    a: Existencia,
    b: Existencia,
    col: 'nombre' | 'cat' | 'stock' | 'precio' | 'costo' | 'margen' | 'valor',
  ): number {
    if (col === 'nombre') {
      const porNombre = a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
      return porNombre !== 0 ? porNombre : a.numero - b.numero;
    }
    if (col === 'cat') {
      const porCat = a.categoria.localeCompare(b.categoria, 'es');
      return porCat !== 0 ? porCat : (a.uso ?? '').localeCompare(b.uso ?? '');
    }
    const valor = (e: Existencia) => {
      if (col === 'stock') return this.n(e.cantidad);
      if (col === 'precio') return this.n(e.precioVenta);
      if (col === 'costo') return this.n(e.costoPromedio);
      if (col === 'margen') return this.margenUnitario(e);
      return this.valorVenta(e);
    };
    return valor(a) - valor(b);
  }

  private coincide(e: Existencia): boolean {
    const nombre = this.qNombre().trim().toLowerCase();
    if (nombre && !`${e.nombre} #${e.numero}`.toLowerCase().includes(nombre)) return false;
    if (this.qCategoria() && e.categoria !== this.qCategoria()) return false;
    if (this.qUso() && (e.uso ?? 'terminado') !== this.qUso()) return false;
    if (!this.empiezaNumero(this.qStock(), this.n(e.cantidad))) return false;
    if (!this.empiezaNumero(this.qPrecio(), this.n(e.precioVenta))) return false;
    if (this.esDueno()) {
      if (!this.empiezaNumero(this.qCosto(), this.n(e.costoPromedio))) return false;
      if (!this.empiezaNumero(this.qMargen(), this.margenUnitario(e))) return false;
      const valor = this.qValor().trim();
      if (
        valor &&
        !this.empiezaNumero(valor, this.valorCompra(e)) &&
        !this.empiezaNumero(valor, this.valorVenta(e))
      ) {
        return false;
      }
    }
    return true;
  }

  private empiezaNumero(consulta: string, valor: number): boolean {
    const q = consulta.trim().replace(/[.\s]/g, '');
    if (!q) return true;
    const entero = String(Math.round(valor));
    return entero.startsWith(q) || String(valor).startsWith(q);
  }
}
