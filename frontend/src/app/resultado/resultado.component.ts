import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../nucleo/api.service';

@Component({
  selector: 'app-resultado',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <section class="page">
      <header>
        <h1>Resultado</h1>
        <p>Ventas, costo de lo vendido, gastos y lo que quedó. Solo dueño.</p>
      </header>
      <form class="card-form" (ngSubmit)="cargar()">
        <label>Desde <input type="date" [(ngModel)]="desde" name="desde" /></label>
        <label>Hasta <input type="date" [(ngModel)]="hasta" name="hasta" /></label>
        <label>
          Sucursal
          <select [(ngModel)]="sucursalId" name="sucursalId">
            <option value="">Todas</option>
            @for (s of sucursales(); track s.id) {
              <option [value]="s.id">{{ s.nombre }}</option>
            }
          </select>
        </label>
        <button class="btn primario" type="submit">Calcular</button>
      </form>
      @if (resumen()) {
        <div class="grid nums">
          <div><span>Ventas</span><strong>{{ resumen()!.ventas | number: '1.0-0' }}</strong></div>
          <div><span>Costo vendido</span><strong>{{ resumen()!.costoVendido | number: '1.0-0' }}</strong></div>
          <div><span>Gastos</span><strong>{{ resumen()!.gastos | number: '1.0-0' }}</strong></div>
          <div><span>Resultado</span><strong>{{ resumen()!.resultado | number: '1.0-0' }}</strong></div>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .nums div {
        padding: 1rem 0;
        border-bottom: 1px solid #d9cbbd;
      }
      .nums span {
        display: block;
        color: #6b5648;
      }
      .nums strong {
        font-family: 'Fraunces', serif;
        font-size: 1.8rem;
      }
    `,
  ],
})
export class ResultadoComponent implements OnInit {
  private readonly api = inject(ApiService);
  sucursales = signal<any[]>([]);
  resumen = signal<any | null>(null);
  desde = '';
  hasta = '';
  sucursalId = '';

  ngOnInit() {
    this.api.get<any[]>('/api/sucursales').subscribe((s) => this.sucursales.set(s));
    this.cargar();
  }

  cargar() {
    const params = new URLSearchParams();
    if (this.desde) params.set('desde', this.desde);
    if (this.hasta) params.set('hasta', this.hasta);
    if (this.sucursalId) params.set('sucursalId', this.sucursalId);
    this.api.get<any>(`/api/resultado?${params}`).subscribe((r) => this.resumen.set(r));
  }
}
