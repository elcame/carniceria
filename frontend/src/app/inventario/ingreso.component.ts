import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../nucleo/api.service';
import { FormularioProveedorComponent } from '../proveedores/componentes/componente-formulario/formulario-proveedor.component';
import { Proveedor } from '../proveedores/models/proveedor';
import { TutorialService } from '../tutorial/tutorial.service';

@Component({
  selector: 'app-ingreso',
  standalone: true,
  imports: [FormsModule, FormularioProveedorComponent],
  template: `
    <section class="page" data-tour="pagina-ingreso">
      <header>
        <h1>Ingreso de inventario</h1>
        <p>Registre la compra del proveedor: sucursal destino, producto, kilos y costo.</p>
      </header>
      <form class="card-form" (ngSubmit)="guardar()" data-tour="form-ingreso">
        <label>
          Proveedor
          <select [(ngModel)]="form.proveedorId" name="proveedorId" data-tour="ingreso-proveedor">
            <option value="">Sin proveedor</option>
            @for (p of proveedores(); track p.id) {
              <option [value]="p.id">{{ p.nombre }}</option>
            }
          </select>
        </label>
        <button class="btn" type="button" (click)="mostrarNuevo.set(!mostrarNuevo())" data-tour="ingreso-nuevo-prov">
          {{ mostrarNuevo() ? 'Ocultar alta rápida' : 'Nuevo proveedor' }}
        </button>
        @if (mostrarNuevo()) {
          <app-formulario-proveedor titulo="Alta rápida de proveedor" (creado)="onProveedorCreado($event)" />
        }
        <label>
          Sucursal
          <select [(ngModel)]="form.sucursalId" name="sucursalId" required data-tour="ingreso-sucursal">
            <option value="">Seleccione</option>
            @for (s of sucursales(); track s.id) {
              <option [value]="s.id">{{ s.nombre }}</option>
            }
          </select>
        </label>
        <label>
          Producto
          <select [(ngModel)]="form.productoId" name="productoId" required data-tour="ingreso-producto">
            <option value="">Seleccione</option>
            @for (p of productos(); track p.id) {
              <option [value]="p.id">{{ p.nombre }}</option>
            }
          </select>
        </label>
        <label>Cantidad <input type="number" step="0.001" [(ngModel)]="form.cantidad" name="cantidad" data-tour="ingreso-cantidad" /></label>
        <label>
          Costo por kilo/unidad
          <input type="number" step="1" [(ngModel)]="form.costoUnitario" name="costoUnitario" data-tour="ingreso-costo" />
        </label>
        <label>Nota <input [(ngModel)]="form.nota" name="nota" /></label>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        @if (ok()) {
          <p class="ok">Ingreso registrado</p>
        }
        <button class="btn primario" type="submit" data-tour="ingreso-guardar">Registrar ingreso</button>
      </form>
    </section>
  `,
})
export class IngresoComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly tutorial = inject(TutorialService);
  sucursales = signal<{ id: string; nombre: string }[]>([]);
  productos = signal<{ id: string; nombre: string }[]>([]);
  proveedores = signal<Proveedor[]>([]);
  mostrarNuevo = signal(false);
  form = { sucursalId: '', productoId: '', proveedorId: '', cantidad: 0, costoUnitario: 0, nota: '' };
  error = signal('');
  ok = signal(false);

  ngOnInit() {
    this.api.get<{ id: string; nombre: string }[]>('/api/sucursales').subscribe((s) => this.sucursales.set(s));
    this.api.get<{ id: string; nombre: string }[]>('/api/productos').subscribe((p) => this.productos.set(p));
    this.cargarProveedores();
  }

  cargarProveedores() {
    this.api.get<Proveedor[]>('/api/proveedores?activos=1').subscribe((p) => this.proveedores.set(p ?? []));
  }

  onProveedorCreado(p: Proveedor) {
    this.cargarProveedores();
    this.form.proveedorId = p.id;
    this.mostrarNuevo.set(false);
  }

  guardar() {
    this.error.set('');
    this.ok.set(false);
    const body: Record<string, unknown> = {
      sucursalId: this.form.sucursalId,
      productoId: this.form.productoId,
      cantidad: String(this.form.cantidad),
      costoUnitario: String(this.form.costoUnitario),
      nota: this.form.nota,
    };
    if (this.form.proveedorId) {
      body['proveedorId'] = this.form.proveedorId;
    }
    this.api.post('/api/entradas', body).subscribe({
      next: () => {
        this.ok.set(true);
        this.form.cantidad = 0;
        this.form.costoUnitario = 0;
        this.form.nota = '';
        this.tutorial.registrarAccion('ingreso-guardado');
      },
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo registrar'),
    });
  }
}
