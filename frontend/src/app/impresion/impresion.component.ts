import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../nucleo/api.service';

@Component({
  selector: 'app-impresion',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <header>
        <h1>Impresión</h1>
        <p>Impresoras de este computador y formato del ticket.</p>
      </header>
      <form class="card-form" (ngSubmit)="guardar()">
        <label>
          Impresora
          <select [(ngModel)]="impresora" name="impresora">
            <option value="">Predeterminada de Windows</option>
            @for (p of impresoras(); track p) {
              <option [value]="p">{{ p }}</option>
            }
          </select>
        </label>
        <label>
          Formato
          <select [(ngModel)]="formato" name="formato">
            <option value="ticket80">Ticket 80 mm</option>
            <option value="ticket58">Ticket 58 mm</option>
            <option value="carta">Hoja carta</option>
          </select>
        </label>
        @if (ok()) { <p class="ok">Preferencias guardadas</p> }
        @if (error()) { <p class="error">{{ error() }}</p> }
        <button class="btn primario" type="submit">Guardar</button>
      </form>
    </section>
  `,
})
export class ImpresionComponent implements OnInit {
  private readonly api = inject(ApiService);
  impresoras = signal<string[]>([]);
  impresora = '';
  formato = 'ticket80';
  ok = signal(false);
  error = signal('');

  ngOnInit() {
    this.api.get<{ impresoras: string[] }>('/api/impresion/impresoras').subscribe({
      next: (r) => this.impresoras.set(r.impresoras ?? []),
      error: (e) => this.error.set(e.error?.error ?? 'No se listaron impresoras'),
    });
    this.api.get<{ impresora: string; formato: string }>('/api/impresion/preferida').subscribe((r) => {
      this.impresora = r.impresora || '';
      this.formato = r.formato || 'ticket80';
    });
  }

  guardar() {
    this.ok.set(false);
    this.error.set('');
    this.api.put('/api/impresion/preferida', { impresora: this.impresora, formato: this.formato }).subscribe({
      next: () => this.ok.set(true),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo guardar'),
    });
  }
}
