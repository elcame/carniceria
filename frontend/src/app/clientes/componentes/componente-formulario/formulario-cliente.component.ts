import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { Cliente } from '../../models/cliente';

@Component({
  selector: 'app-formulario-cliente',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="form" (ngSubmit)="guardar()">
      <label>
        Nombre
        <input [(ngModel)]="nombre" name="nombre" required autocomplete="name" />
      </label>
      <label>
        Teléfono
        <input [(ngModel)]="telefono" name="telefono" autocomplete="tel" />
      </label>
      <label>
        Documento
        <input [(ngModel)]="documento" name="documento" autocomplete="off" />
      </label>
      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      <div class="acciones">
        <button type="submit" class="btn primario" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar cliente' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .form {
        display: grid;
        gap: 0.75rem;
      }
      .aviso-error {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-weight: 600;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
      }
    `,
  ],
})
export class FormularioClienteComponent {
  private readonly api = inject(ApiService);
  readonly creado = output<Cliente>();

  nombre = '';
  telefono = '';
  documento = '';
  guardando = signal(false);
  error = signal('');

  guardar() {
    this.error.set('');
    const nombre = this.nombre.trim();
    if (!nombre) {
      this.error.set('Escriba el nombre del cliente.');
      return;
    }
    this.guardando.set(true);
    this.api
      .post<Cliente>('/api/clientes', {
        nombre,
        telefono: this.telefono.trim(),
        documento: this.documento.trim(),
      })
      .subscribe({
        next: (c) => {
          this.guardando.set(false);
          this.creado.emit(c);
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(e?.error?.error ?? 'No se pudo guardar el cliente');
        },
      });
  }
}
