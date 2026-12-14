import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../nucleo/api.service';

@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <section class="page">
      <header>
        <h1>Clientes</h1>
        <p>Registro e historial de compras.</p>
      </header>
      <form class="card-form" (ngSubmit)="crear()">
        <label>Nombre <input [(ngModel)]="nuevo.nombre" name="nombre" required /></label>
        <label>Teléfono <input [(ngModel)]="nuevo.telefono" name="telefono" /></label>
        <label>Documento <input [(ngModel)]="nuevo.documento" name="documento" /></label>
        <button class="btn primario" type="submit">Guardar</button>
      </form>
      <label>Buscar <input [(ngModel)]="q" name="q" (ngModelChange)="buscar()" /></label>
      <div class="grid">
        <ul class="lista">
          @for (c of clientes(); track c.id) {
            <li>
              <button type="button" class="link" (click)="ver(c.id)">{{ c.nombre }}</button>
              <span>{{ c.telefono }}</span>
            </li>
          }
        </ul>
        <div>
          <h2>Compras</h2>
          <table>
            <thead><tr><th>#</th><th>Total</th><th>Estado</th><th>Fecha</th></tr></thead>
            <tbody>
              @for (c of compras(); track c.ventaId) {
                <tr>
                  <td>{{ c.consecutivo }}</td>
                  <td>{{ c.total | number: '1.0-0' }}</td>
                  <td>{{ c.estado }}</td>
                  <td>{{ c.creadaEn }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
})
export class ClientesComponent implements OnInit {
  private readonly api = inject(ApiService);
  clientes = signal<any[]>([]);
  compras = signal<any[]>([]);
  q = '';
  nuevo = { nombre: '', telefono: '', documento: '' };

  ngOnInit() {
    this.buscar();
  }

  buscar() {
    this.api.get<any[]>(`/api/clientes?q=${encodeURIComponent(this.q)}`).subscribe((c) => this.clientes.set(c));
  }

  crear() {
    this.api.post('/api/clientes', this.nuevo).subscribe(() => {
      this.nuevo = { nombre: '', telefono: '', documento: '' };
      this.buscar();
    });
  }

  ver(id: string) {
    this.api.get<any[]>(`/api/clientes/${id}/compras`).subscribe((c) => this.compras.set(c));
  }
}
