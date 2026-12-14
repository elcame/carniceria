import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../nucleo/api.service';
import { AuthService } from '../nucleo/auth.service';

interface Existencia {
  productoId: string;
  nombre: string;
  cantidad: string;
  costoPromedio?: string;
}

@Component({
  selector: 'app-preparacion',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <section class="page" data-tour="pagina-preparacion">
      <header>
        <h1>Preparación</h1>
        <p>Molida, relajada y otras. La merma queda registrada y el dueño ve el precio sugerido.</p>
      </header>

      <form class="card-form" (ngSubmit)="guardar()" data-tour="form-preparacion">
        <h2>Insumos</h2>
        <label>
          Corte
          <select [(ngModel)]="insumoProducto" name="insumoProducto">
            <option value="">Seleccione</option>
            @for (p of productos(); track p.productoId) {
              <option [value]="p.productoId">{{ p.nombre }} ({{ p.cantidad }})</option>
            }
          </select>
        </label>
        <label>Peso que entra <input type="number" step="0.001" [(ngModel)]="insumoPeso" name="insumoPeso" /></label>
        <button class="btn" type="button" (click)="addInsumo()">Agregar insumo</button>
        <ul>
          @for (i of insumos(); track $index) {
            <li>{{ nombre(i.productoId) }} — {{ i.peso }} kg</li>
          }
        </ul>

        <h2>Resultado</h2>
        <label>
          <input type="checkbox" [(ngModel)]="crearNuevo" name="crearNuevo" /> Crear producto nuevo
        </label>
        @if (crearNuevo) {
          <label>Nombre <input [(ngModel)]="nuevoNombre" name="nuevoNombre" placeholder="Carne molida" /></label>
          <label>Precio de venta <input type="number" [(ngModel)]="nuevoPrecio" name="nuevoPrecio" /></label>
        } @else {
          <label>
            Producto existente
            <select [(ngModel)]="productoResultadoId" name="productoResultadoId">
              <option value="">Seleccione</option>
              @for (p of productos(); track p.productoId) {
                <option [value]="p.productoId">{{ p.nombre }}</option>
              }
            </select>
          </label>
          <label>
            <input type="checkbox" [(ngModel)]="actualizarPrecio" name="actualizarPrecio" /> Actualizar precio de venta
          </label>
          @if (actualizarPrecio) {
            <label>Nuevo precio <input type="number" [(ngModel)]="precioVenta" name="precioVenta" /></label>
          }
        }
        <label>Peso que sale <input type="number" step="0.001" [(ngModel)]="pesoResultado" name="pesoResultado" /></label>
        @if (auth.esDueno() && sugerido() !== null) {
          <p class="ok">Precio sugerido (solo carne): {{ sugerido() | number: '1.0-0' }} / kg</p>
        }
        <p>Merma estimada: {{ merma() | number: '1.3-3' }} kg</p>
        @if (error()) { <p class="error">{{ error() }}</p> }
        <button class="btn primario" type="submit">Registrar preparación</button>
      </form>

      <h2>Del día / recientes</h2>
      <table>
        <thead><tr><th>Resultado</th><th>Peso</th><th>Merma</th>@if (auth.esDueno()) { <th>Sugerido</th> }</tr></thead>
        <tbody>
          @for (p of historial(); track p.id) {
            <tr>
              <td>{{ p.productoResultadoId }}</td>
              <td>{{ p.pesoResultado }}</td>
              <td>{{ p.mermaKg }}</td>
              @if (auth.esDueno()) { <td>{{ p.costoSugerido | number: '1.0-0' }}</td> }
            </tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class PreparacionComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  productos = signal<Existencia[]>([]);
  historial = signal<any[]>([]);
  insumos = signal<{ productoId: string; peso: number }[]>([]);
  insumoProducto = '';
  insumoPeso = 0;
  crearNuevo = false;
  nuevoNombre = '';
  nuevoPrecio = 0;
  productoResultadoId = '';
  actualizarPrecio = false;
  precioVenta = 0;
  pesoResultado = 0;
  error = signal('');

  merma = computed(() => {
    const entra = this.insumos().reduce((a, i) => a + i.peso, 0);
    return Math.max(0, entra - this.pesoResultado);
  });

  sugerido = computed(() => {
    if (!this.auth.esDueno() || this.pesoResultado <= 0) return null;
    let costo = 0;
    for (const i of this.insumos()) {
      const p = this.productos().find((x) => x.productoId === i.productoId);
      costo += i.peso * Number(p?.costoPromedio ?? 0);
    }
    return costo / this.pesoResultado;
  });

  ngOnInit() {
    this.api.get<Existencia[]>('/api/existencias').subscribe((p) => this.productos.set(p));
    this.api.get<any[]>('/api/preparaciones').subscribe((h) => this.historial.set(h));
  }

  nombre(id: string) {
    return this.productos().find((p) => p.productoId === id)?.nombre ?? id;
  }

  addInsumo() {
    if (!this.insumoProducto || this.insumoPeso <= 0) return;
    this.insumos.update((xs) => [...xs, { productoId: this.insumoProducto, peso: this.insumoPeso }]);
    this.insumoProducto = '';
    this.insumoPeso = 0;
  }

  guardar() {
    this.error.set('');
    const body: any = {
      insumos: this.insumos().map((i) => ({ productoId: i.productoId, peso: String(i.peso) })),
      pesoResultado: String(this.pesoResultado),
      precioVenta: String(this.precioVenta || this.nuevoPrecio),
      actualizarPrecioVenta: this.actualizarPrecio,
    };
    if (this.crearNuevo) {
      body.nuevoProductoNombre = this.nuevoNombre;
      body.nuevoProductoPrecio = String(this.nuevoPrecio);
    } else {
      body.productoResultadoId = this.productoResultadoId;
    }
    this.api.post('/api/preparaciones', body).subscribe({
      next: () => {
        this.insumos.set([]);
        this.pesoResultado = 0;
        this.api.get<any[]>('/api/preparaciones').subscribe((h) => this.historial.set(h));
        this.api.get<Existencia[]>('/api/existencias').subscribe((p) => this.productos.set(p));
      },
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo guardar'),
    });
  }
}
