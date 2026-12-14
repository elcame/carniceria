import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../nucleo/api.service';

@Component({
  selector: 'app-gastos',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <section class="page">
      <header>
        <h1>Gastos</h1>
        <p>Nómina, luz, arriendo, agua y otros de la sucursal activa.</p>
      </header>
      <form class="card-form" (ngSubmit)="crear()">
        <label>
          Categoría
          <select [(ngModel)]="form.categoria" name="categoria">
            <option value="nomina">Nómina</option>
            <option value="luz">Luz</option>
            <option value="arriendo">Arriendo</option>
            <option value="agua">Agua</option>
            <option value="otro">Otro</option>
          </select>
        </label>
        <label>Monto <input type="number" [(ngModel)]="form.monto" name="monto" /></label>
        @if (form.categoria === 'nomina') {
          <label>Empleado <input [(ngModel)]="form.nombreEmpleado" name="nombreEmpleado" /></label>
        }
        <label>Nota <input [(ngModel)]="form.nota" name="nota" /></label>
        <label>Fecha <input type="date" [(ngModel)]="form.fecha" name="fecha" /></label>
        <button class="btn primario" type="submit">Guardar gasto</button>
      </form>
      <table>
        <thead><tr><th>Fecha</th><th>Cat.</th><th>Monto</th><th>Detalle</th></tr></thead>
        <tbody>
          @for (g of gastos(); track g.id) {
            <tr>
              <td>{{ g.fecha }}</td>
              <td>{{ g.categoria }}</td>
              <td>{{ g.monto | number: '1.0-0' }}</td>
              <td>{{ g.nombreEmpleado || g.nota }}</td>
            </tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class GastosComponent implements OnInit {
  private readonly api = inject(ApiService);
  gastos = signal<any[]>([]);
  form = { categoria: 'luz', monto: 0, nota: '', nombreEmpleado: '', fecha: '' };

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<any[]>('/api/gastos').subscribe((g) => this.gastos.set(g));
  }

  crear() {
    this.api
      .post('/api/gastos', { ...this.form, monto: String(this.form.monto) })
      .subscribe(() => {
        this.form = { categoria: 'luz', monto: 0, nota: '', nombreEmpleado: '', fecha: '' };
        this.cargar();
      });
  }
}
