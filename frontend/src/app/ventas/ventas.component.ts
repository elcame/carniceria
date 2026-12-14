import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../nucleo/api.service';

interface Existencia {
  productoId: string;
  nombre: string;
  unidad: string;
  precioVenta: string;
  cantidad: string;
}

interface Linea {
  productoId: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

interface Venta {
  id: string;
  consecutivo: number;
  total: string;
  estado: string;
  creadaEn: string;
}

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <section class="page" data-tour="pagina-ventas">
      <header>
        <h1>Ventas del día</h1>
        <p>Cobro por kilo o unidad, con precio editable y anulación.</p>
      </header>

      <div class="grid">
        <form class="card-form" (ngSubmit)="agregar()" data-tour="form-venta">
          <h2>Nueva venta</h2>
          <label>
            Producto
            <select [(ngModel)]="productoId" name="productoId" required data-tour="venta-producto">
              <option value="">Seleccione</option>
              @for (p of productos(); track p.productoId) {
                <option [value]="p.productoId">{{ p.nombre }} ({{ p.cantidad }} {{ p.unidad }})</option>
              }
            </select>
          </label>
          <label>Cantidad / kg <input type="number" step="0.001" [(ngModel)]="cantidad" name="cantidad" /></label>
          <label>Precio unitario <input type="number" step="1" [(ngModel)]="precio" name="precio" /></label>
          <button class="btn" type="submit">Agregar línea</button>
        </form>

        <div>
          <h2>Ticket</h2>
          <ul class="lista">
            @for (l of lineas(); track $index) {
              <li>
                {{ l.nombre }} — {{ l.cantidad }} × {{ l.precioUnitario | number: '1.0-0' }}
                <button type="button" class="link" (click)="quitar($index)">Quitar</button>
              </li>
            }
          </ul>
          <p class="total">Total: {{ total() | number: '1.0-0' }}</p>
          <button class="btn primario" type="button" data-tour="btn-cobrar" (click)="cobrar()" [disabled]="!lineas().length">Cobrar e imprimir</button>
          @if (mensaje()) {
            <p class="ok">{{ mensaje() }}</p>
          }
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
        </div>
      </div>

      <h2>Hoy</h2>
      <table>
        <thead>
          <tr><th>#</th><th>Total</th><th>Estado</th><th></th></tr>
        </thead>
        <tbody>
          @for (v of ventas(); track v.id) {
            <tr>
              <td>{{ v.consecutivo }}</td>
              <td>{{ v.total | number: '1.0-0' }}</td>
              <td>{{ v.estado }}</td>
              <td>
                @if (v.estado === 'vigente') {
                  <button type="button" class="link" (click)="anular(v.id)">Anular</button>
                }
                <button type="button" class="link" (click)="reimprimir(v.id)">Reimprimir</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class VentasComponent implements OnInit {
  private readonly api = inject(ApiService);
  productos = signal<Existencia[]>([]);
  ventas = signal<Venta[]>([]);
  lineas = signal<Linea[]>([]);
  productoId = '';
  cantidad = 1;
  precio = 0;
  mensaje = signal('');
  error = signal('');

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<Existencia[]>('/api/existencias').subscribe((p) => this.productos.set(p));
    this.api.get<Venta[]>('/api/ventas').subscribe((v) => this.ventas.set(v));
  }

  agregar() {
    const p = this.productos().find((x) => x.productoId === this.productoId);
    if (!p) return;
    const precio = this.precio || Number(p.precioVenta);
    this.lineas.update((xs) => [
      ...xs,
      { productoId: p.productoId, nombre: p.nombre, cantidad: this.cantidad, precioUnitario: precio },
    ]);
    this.cantidad = 1;
    this.precio = 0;
    this.productoId = '';
  }

  quitar(i: number) {
    this.lineas.update((xs) => xs.filter((_, idx) => idx !== i));
  }

  total() {
    return this.lineas().reduce((acc, l) => acc + l.cantidad * l.precioUnitario, 0);
  }

  cobrar() {
    this.error.set('');
    this.mensaje.set('');
    this.api
      .post<{ id: string }>('/api/ventas', {
        items: this.lineas().map((l) => ({
          productoId: l.productoId,
          cantidad: String(l.cantidad),
          precioUnitario: String(l.precioUnitario),
        })),
      })
      .subscribe({
        next: (v) => {
          this.lineas.set([]);
          this.mensaje.set('Venta registrada');
          this.api.post(`/api/impresion/imprimir/${v.id}`, {}).subscribe({
            error: () => this.mensaje.set('Venta ok; revise la impresora en Impresión'),
          });
          this.cargar();
        },
        error: (e) => this.error.set(e.error?.error ?? 'No se pudo cobrar'),
      });
  }

  anular(id: string) {
    const motivo = prompt('Motivo de anulación');
    if (!motivo) return;
    this.api.post(`/api/ventas/${id}/anular`, { motivo }).subscribe({
      next: () => this.cargar(),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo anular'),
    });
  }

  reimprimir(id: string) {
    this.api.post(`/api/impresion/imprimir/${id}`, {}).subscribe({
      next: () => this.mensaje.set('Reimpreso'),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo imprimir'),
    });
  }
}
