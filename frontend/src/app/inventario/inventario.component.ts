import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../nucleo/api.service';
import { AuthService } from '../nucleo/auth.service';
import { FormularioProveedorComponent } from '../proveedores/componentes/componente-formulario/formulario-proveedor.component';
import { TutorialService } from '../tutorial/tutorial.service';

interface Existencia {
  productoId: string;
  nombre: string;
  categoria: string;
  unidad: string;
  precioVenta: string;
  cantidad: string;
  costoPromedio?: string;
}

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [FormsModule, DecimalPipe, FormularioProveedorComponent],
  template: `
    <section class="page" data-tour="pagina-inventario">
      <header>
        <h1>Inventario</h1>
        <p>Existencias de la sucursal activa.</p>
      </header>

      @if (auth.esDueno()) {
        <div class="grid">
          <form class="card-form" (ngSubmit)="crearProducto()" data-tour="form-producto">
          <h2>Nuevo producto</h2>
          <label>Nombre <input [(ngModel)]="nuevo.nombre" name="nombre" required data-tour="prod-nombre" /></label>
          <label>
            Categoría
            <select [(ngModel)]="nuevo.categoria" name="categoria">
              <option value="res">Res</option>
              <option value="cerdo">Cerdo</option>
              <option value="pollo">Pollo</option>
              <option value="embutido">Embutido</option>
              <option value="preparado">Preparado</option>
              <option value="otro">Otro</option>
            </select>
          </label>
          <label>
            Unidad
            <select [(ngModel)]="nuevo.unidad" name="unidad">
              <option value="kg">kg</option>
              <option value="unidad">unidad</option>
            </select>
          </label>
          <label>Precio de venta <input type="number" [(ngModel)]="nuevo.precioVenta" name="precioVenta" /></label>
          <button class="btn primario" type="submit" data-tour="prod-guardar">Guardar producto</button>
        </form>
          <div data-tour="alta-proveedor-inv">
            <app-formulario-proveedor titulo="Registrar proveedor" (creado)="okProv.set(true)" />
            @if (okProv()) {
              <p class="ok">Proveedor guardado. También puede verlos en Proveedores.</p>
            }
          </div>
        </div>
      }

      <table data-tour="tabla-existencias">
        <thead>
          <tr>
            <th>Producto</th><th>Cat.</th><th>Stock</th><th>Precio</th>
            @if (auth.esDueno()) { <th>Costo</th> }
          </tr>
        </thead>
        <tbody>
          @for (e of existencias(); track e.productoId) {
            <tr>
              <td>{{ e.nombre }}</td>
              <td>{{ e.categoria }}</td>
              <td>{{ e.cantidad }} {{ e.unidad }}</td>
              <td>{{ e.precioVenta | number: '1.0-0' }}</td>
              @if (auth.esDueno()) {
                <td>{{ e.costoPromedio | number: '1.0-0' }}</td>
              }
            </tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class InventarioComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly tutorial = inject(TutorialService);
  existencias = signal<Existencia[]>([]);
  okProv = signal(false);
  nuevo = { nombre: '', categoria: 'res', unidad: 'kg', precioVenta: 0 };

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<Existencia[]>('/api/existencias').subscribe((e) => this.existencias.set(e));
  }

  crearProducto() {
    this.api
      .post('/api/productos', {
        ...this.nuevo,
        precioVenta: String(this.nuevo.precioVenta),
      })
      .subscribe(() => {
        this.nuevo = { nombre: '', categoria: 'res', unidad: 'kg', precioVenta: 0 };
        this.cargar();
        this.tutorial.registrarAccion('producto-guardado');
      });
  }
}
