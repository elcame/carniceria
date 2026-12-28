import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../nucleo/api.service';
import { MetodoPago } from './models/metodo-pago';

@Component({
  selector: 'app-metodos-pago',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page metodos">
      <header>
        <h1>Métodos de pago</h1>
        <p>Estos métodos se usan al comprar y al pagarle a un proveedor.</p>
      </header>

      <form class="alta" (ngSubmit)="crear()">
        <label>
          Nuevo método
          <input name="nombre" [(ngModel)]="nombreNuevo" placeholder="Ej. Daviplata" />
        </label>
        <button class="btn primario" type="submit" [disabled]="guardando()">Agregar</button>
      </form>

      @if (error()) {
        <p class="aviso" role="alert">{{ error() }}</p>
      }

      <ul>
        @for (m of metodos(); track m.id) {
          <li [class.inactivo]="!m.activo">
            @if (editandoId() === m.id) {
              <input [(ngModel)]="nombreEdicion" [ngModelOptions]="{ standalone: true }" />
              <button type="button" class="btn primario" (click)="guardarEdicion(m)">Guardar</button>
              <button type="button" class="btn" (click)="cancelarEdicion()">Cancelar</button>
            } @else {
              <span>{{ m.nombre }}</span>
              <small>{{ m.activo ? 'Activo' : 'Inactivo' }}</small>
              <button type="button" class="btn" (click)="abrirEdicion(m)">Renombrar</button>
              <button type="button" class="btn" (click)="cambiarActivo(m)">
                {{ m.activo ? 'Desactivar' : 'Activar' }}
              </button>
            }
          </li>
        }
      </ul>
    </section>
  `,
  styles: [
    `
      .metodos {
        max-width: 40rem;
      }
      header p {
        color: var(--muted);
      }
      .alta {
        display: flex;
        gap: 0.75rem;
        align-items: flex-end;
        flex-wrap: wrap;
        margin: 1.2rem 0;
      }
      label {
        display: grid;
        gap: 0.35rem;
        font-weight: 600;
        flex: 1 1 14rem;
      }
      input {
        min-height: 2.6rem;
        padding: 0.5rem 0.75rem;
        border: 1px solid #cbbbaa;
        border-radius: 8px;
        background: #fffaf4;
        font: inherit;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.65rem;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        padding: 0.75rem 0.85rem;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--paper);
      }
      li span {
        font-weight: 600;
        margin-right: auto;
      }
      li small {
        color: var(--muted);
      }
      li.inactivo {
        opacity: 0.7;
      }
      .aviso {
        color: #8b1e18;
        font-weight: 600;
      }
    `,
  ],
})
export class MetodosPagoComponent implements OnInit {
  private readonly api = inject(ApiService);
  metodos = signal<MetodoPago[]>([]);
  error = signal('');
  guardando = signal(false);
  editandoId = signal<string | null>(null);
  nombreNuevo = '';
  nombreEdicion = '';

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<MetodoPago[]>('/api/metodos-pago').subscribe({
      next: (lista) => this.metodos.set(lista ?? []),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudieron cargar los métodos'),
    });
  }

  crear() {
    const nombre = this.nombreNuevo.trim();
    if (!nombre) {
      this.error.set('Escriba el nombre del método');
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    this.api.post<MetodoPago>('/api/metodos-pago', { nombre }).subscribe({
      next: () => {
        this.nombreNuevo = '';
        this.guardando.set(false);
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e.error?.error ?? 'No se pudo agregar el método');
      },
    });
  }

  abrirEdicion(m: MetodoPago) {
    this.editandoId.set(m.id);
    this.nombreEdicion = m.nombre;
  }

  cancelarEdicion() {
    this.editandoId.set(null);
    this.nombreEdicion = '';
  }

  guardarEdicion(m: MetodoPago) {
    this.api.put<MetodoPago>(`/api/metodos-pago/${m.id}`, { nombre: this.nombreEdicion, activo: m.activo }).subscribe({
      next: () => {
        this.cancelarEdicion();
        this.cargar();
      },
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo guardar el método'),
    });
  }

  cambiarActivo(m: MetodoPago) {
    this.api.put<MetodoPago>(`/api/metodos-pago/${m.id}`, { nombre: m.nombre, activo: !m.activo }).subscribe({
      next: () => this.cargar(),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo actualizar el método'),
    });
  }
}
