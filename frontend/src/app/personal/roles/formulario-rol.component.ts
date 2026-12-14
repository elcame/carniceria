import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../nucleo/api.service';
import { RolPersonal } from '../models/persona';

@Component({
  selector: 'app-formulario-rol',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="form" (ngSubmit)="guardar()">
      <label>
        <span>Nombre del rol</span>
        <input [(ngModel)]="form.nombre" name="nombre" required placeholder="Ej. Preparador, Domiciliario…" />
      </label>
      <label>
        <span>Descripción</span>
        <textarea [(ngModel)]="form.descripcion" name="descripcion" rows="2" placeholder="Qué hace en el negocio"></textarea>
      </label>
      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      <button class="btn primario" type="submit" [disabled]="guardando()">
        {{ guardando() ? 'Guardando…' : 'Guardar rol' }}
      </button>
    </form>
  `,
  styles: [
    `
      .form {
        display: grid;
        gap: 0.85rem;
      }
      label {
        display: grid;
        gap: 0.3rem;
        font-size: 0.9rem;
      }
      span {
        font-weight: 600;
        color: #5a4338;
      }
      input,
      textarea {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        background: #fff;
      }
      .aviso-error {
        margin: 0;
        padding: 0.65rem 0.8rem;
        border-radius: 10px;
        background: rgba(139, 30, 24, 0.08);
        border: 1px solid rgba(139, 30, 24, 0.28);
        color: #8b1e18;
        font-weight: 600;
        font-size: 0.9rem;
      }
      .btn:disabled {
        opacity: 0.65;
      }
    `,
  ],
})
export class FormularioRolComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly inicial = input<RolPersonal | null>(null);
  readonly guardado = output<RolPersonal>();

  form = { nombre: '', descripcion: '' };
  error = signal('');
  guardando = signal(false);

  ngOnInit() {
    const r = this.inicial();
    if (r) this.form = { nombre: r.nombre, descripcion: r.descripcion };
  }

  guardar() {
    this.error.set('');
    if (!this.form.nombre.trim()) {
      this.error.set('Escriba el nombre del rol.');
      return;
    }
    this.guardando.set(true);
    const actual = this.inicial();
    const req = actual
      ? this.api.put<RolPersonal>(`/api/roles-personal/${actual.id}`, this.form)
      : this.api.post<RolPersonal>('/api/roles-personal', this.form);
    req.subscribe({
      next: (rol) => {
        this.guardando.set(false);
        this.guardado.emit(rol);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo guardar el rol.');
      },
    });
  }
}
