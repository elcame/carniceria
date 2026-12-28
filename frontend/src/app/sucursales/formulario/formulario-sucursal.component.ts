import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../nucleo/api.service';
import { Sucursal } from '../models/sucursal';

@Component({
  selector: 'app-formulario-sucursal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form
      class="form-suc"
      [class.form-suc--plano]="plano()"
      (ngSubmit)="guardar()"
      data-tour="form-sucursal"
    >
      <header class="form-suc__cabecera">
        @if (!plano()) {
          <h2>{{ sucursal() ? 'Editar sucursal' : 'Nueva sucursal' }}</h2>
        }
        <p>Nombre obligatorio. La dirección ayuda a distinguir el local.</p>
      </header>

      <label class="campo">
        <span>Nombre</span>
        <input
          [(ngModel)]="form.nombre"
          name="nombre"
          required
          placeholder="Ej. Principal, Centro…"
          data-tour="suc-nombre"
        />
      </label>

      <label class="campo">
        <span>Dirección</span>
        <input [(ngModel)]="form.direccion" name="direccion" placeholder="Opcional" />
      </label>

      @if (sucursal(); as actual) {
        <label class="campo">
          <span>Impresión</span>
          <select [(ngModel)]="form.formatoImpresion" name="formatoImpresion">
            <option value="ticket80">Ticket 80 mm</option>
            <option value="ticket58">Ticket 58 mm</option>
            <option value="carta">Carta</option>
          </select>
        </label>
        <label class="campo campo--linea">
          <input type="checkbox" [(ngModel)]="form.activa" name="activa" />
          <span>Sucursal activa</span>
        </label>
      }

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      <button class="btn primario" type="submit" [disabled]="guardando()" data-tour="suc-guardar">
        {{ guardando() ? 'Guardando…' : sucursal() ? 'Guardar cambios' : 'Crear sucursal' }}
      </button>
    </form>
  `,
  styles: [
    `
      .form-suc {
        display: grid;
        gap: 1rem;
        padding: 1.15rem 1.2rem 1.25rem;
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.05);
      }
      .form-suc--plano {
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: 0;
        box-shadow: none;
      }
      .form-suc__cabecera h2 {
        margin: 0;
        font-size: 1.35rem;
      }
      .form-suc__cabecera p {
        margin: 0;
        color: var(--muted);
        font-size: 0.92rem;
      }
      .form-suc:not(.form-suc--plano) .form-suc__cabecera p {
        margin-top: 0.35rem;
      }
      .campo {
        display: grid;
        gap: 0.35rem;
        font-size: 0.88rem;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo input {
        width: 100%;
        margin: 0;
        font: inherit;
        color: var(--ink);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        min-height: 2.65rem;
      }
      .campo input:focus,
      .campo select:focus {
        outline: none;
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.2);
      }
      .campo select {
        width: 100%;
        margin: 0;
        font: inherit;
        color: var(--ink);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        min-height: 2.65rem;
      }
      .campo--linea {
        grid-template-columns: auto 1fr;
        align-items: center;
      }
      .campo--linea input {
        width: auto;
        min-height: auto;
      }
      .aviso-error {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.92rem;
        font-weight: 600;
      }
      .btn:disabled {
        opacity: 0.65;
        cursor: wait;
      }
    `,
  ],
})
export class FormularioSucursalComponent {
  private readonly api = inject(ApiService);
  /** Sin tarjeta propia: para usar dentro de un modal. */
  readonly plano = input(false);
  readonly sucursal = input<Sucursal | null>(null);
  readonly creada = output<Sucursal>();
  readonly guardada = output<Sucursal>();

  form = { nombre: '', direccion: '', formatoImpresion: 'ticket80', activa: true };
  error = signal('');
  guardando = signal(false);

  constructor() {
    effect(() => {
      const actual = this.sucursal();
      if (!actual) return;
      this.form = {
        nombre: actual.nombre,
        direccion: actual.direccion,
        formatoImpresion: actual.formatoImpresion || 'ticket80',
        activa: actual.activa,
      };
    });
  }

  guardar() {
    this.error.set('');
    if (!this.form.nombre.trim()) {
      this.error.set('Escriba el nombre de la sucursal.');
      return;
    }
    this.guardando.set(true);
    const actual = this.sucursal();
    const pedido = actual
      ? this.api.put<Sucursal>(`/api/sucursales/${actual.id}`, this.form)
      : this.api.post<Sucursal>('/api/sucursales', {
          nombre: this.form.nombre,
          direccion: this.form.direccion,
        });
    pedido.subscribe({
      next: (s) => {
        this.guardando.set(false);
        if (actual) this.guardada.emit(s);
        else {
          this.form = { nombre: '', direccion: '', formatoImpresion: 'ticket80', activa: true };
          this.creada.emit(s);
        }
      },
      error: (e) => {
        this.guardando.set(false);
        const msg = e?.error?.error;
        this.error.set(
          typeof msg === 'string' && msg.trim()
            ? msg
            : actual
              ? 'No se pudo guardar la sucursal.'
              : 'No se pudo crear la sucursal.',
        );
      },
    });
  }
}
