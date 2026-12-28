import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../nucleo/api.service';

interface DatosNegocio {
  nombre: string;
  nit: string;
  telefono: string;
  direccion: string;
}

@Component({
  selector: 'app-negocio',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page negocio">
      <header>
        <h1>Negocio</h1>
        <p>Estos datos salen en el recibo. Puede completarlos cuando quiera.</p>
      </header>

      <form (ngSubmit)="guardar()">
        <label>
          Nombre del negocio
          <input name="nombre" [(ngModel)]="form.nombre" required />
        </label>
        <label>
          NIT o documento
          <input name="nit" [(ngModel)]="form.nit" />
        </label>
        <label>
          Teléfono
          <input name="telefono" [(ngModel)]="form.telefono" />
        </label>
        <label>
          Dirección
          <input name="direccion" [(ngModel)]="form.direccion" />
        </label>

        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
        }
        @if (ok()) {
          <p class="ok">Datos guardados</p>
        }

        <button class="btn primario" type="submit" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar datos' }}
        </button>
      </form>
    </section>
  `,
  styles: [
    `
      .negocio {
        max-width: 36rem;
      }
      header p {
        color: #6b5648;
      }
      form {
        display: grid;
        gap: 0.9rem;
        margin-top: 1.2rem;
      }
      label {
        display: grid;
        gap: 0.35rem;
        font-weight: 600;
      }
      input {
        min-height: 2.7rem;
        padding: 0.55rem 0.75rem;
        border: 1px solid #cbbbaa;
        border-radius: 6px;
        background: #fffaf4;
        font: inherit;
      }
      .aviso {
        margin: 0;
        color: #8b1e18;
      }
      .ok {
        margin: 0;
        color: #2f6b3a;
        font-weight: 600;
      }
    `,
  ],
})
export class NegocioComponent implements OnInit {
  private readonly api = inject(ApiService);
  form: DatosNegocio = { nombre: '', nit: '', telefono: '', direccion: '' };
  error = signal('');
  ok = signal(false);
  guardando = signal(false);

  ngOnInit() {
    this.api.get<DatosNegocio>('/api/negocio').subscribe({
      next: (d) => (this.form = d),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudieron cargar los datos'),
    });
  }

  guardar() {
    if (this.guardando()) return;
    this.error.set('');
    this.ok.set(false);
    this.guardando.set(true);
    this.api.put<DatosNegocio>('/api/negocio', this.form).subscribe({
      next: (d) => {
        this.form = d;
        this.guardando.set(false);
        this.ok.set(true);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e.error?.error ?? 'No se pudieron guardar los datos');
      },
    });
  }
}
