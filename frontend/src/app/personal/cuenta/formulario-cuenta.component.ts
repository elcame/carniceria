import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../nucleo/api.service';
import { Persona } from '../models/persona';

@Component({
  selector: 'app-formulario-cuenta',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="form" (ngSubmit)="guardar()">
      <p class="resumen">
        <strong>{{ persona().nombre }}</strong>
        entra como cajero en
        <strong>{{ persona().sucursalNombre || 'la sucursal asignada' }}</strong>.
        Las pantallas son las de su rol, {{ persona().rolNombre }}.
      </p>
      @if (!persona().sucursalId) {
        <p class="aviso-error" role="alert">Asigne una sucursal en Editar antes de crear la cuenta.</p>
      }
      <label>
        Correo
        <input type="email" name="email" [(ngModel)]="email" required autocomplete="off" />
      </label>
      <label>
        Clave
        <input type="password" name="password" [(ngModel)]="password" required minlength="6" autocomplete="new-password" />
      </label>
      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      <div class="acciones">
        <button type="button" class="btn" (click)="cerrado.emit()" [disabled]="guardando()">Cancelar</button>
        <button type="submit" class="btn primario" [disabled]="guardando() || !persona().sucursalId">
          {{ guardando() ? 'Creando…' : 'Crear cuenta' }}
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
      .resumen {
        margin: 0;
        line-height: 1.45;
      }
      label {
        display: grid;
        gap: 0.3rem;
        font-weight: 600;
        color: #5a4338;
      }
      input {
        font: inherit;
        font-weight: 450;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        background: #fff;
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
        gap: 0.55rem;
      }
    `,
  ],
})
export class FormularioCuentaComponent {
  private readonly api = inject(ApiService);
  readonly persona = input.required<Persona>();
  readonly cerrado = output<void>();
  readonly creada = output<void>();

  email = '';
  password = '';
  guardando = signal(false);
  error = signal('');

  guardar() {
    this.error.set('');
    if (!this.persona().sucursalId) {
      this.error.set('Asigne una sucursal en Editar antes de crear la cuenta.');
      return;
    }
    this.guardando.set(true);
    this.api.post(`/api/personal/${this.persona().id}/cuenta`, { email: this.email, password: this.password }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.creada.emit();
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo crear la cuenta');
      },
    });
  }
}
