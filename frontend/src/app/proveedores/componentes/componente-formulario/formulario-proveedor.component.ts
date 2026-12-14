import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { TutorialService } from '../../../tutorial/tutorial.service';
import { Proveedor } from '../../models/proveedor';

@Component({
  selector: 'app-formulario-proveedor',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form
      class="form-prov"
      [class.form-prov--plano]="plano()"
      (ngSubmit)="guardar()"
      data-tour="form-proveedor"
    >
      <header class="form-prov__cabecera">
        @if (!plano()) {
          <h2>{{ titulo() }}</h2>
        }
        <p>Nombre es obligatorio. El resto ayuda al pedir o pagar.</p>
      </header>

      <div class="form-prov__campos">
        <label class="campo campo--ancho">
          <span>Nombre</span>
          <input
            [(ngModel)]="form.nombre"
            name="nombre"
            required
            autocomplete="organization"
            placeholder="Ej. Frigorífico El Corral"
            data-tour="prov-nombre"
          />
        </label>
        <label class="campo">
          <span>NIT</span>
          <input [(ngModel)]="form.nit" name="nit" inputmode="numeric" placeholder="Opcional" />
        </label>
        <label class="campo">
          <span>Teléfono</span>
          <input [(ngModel)]="form.telefono" name="telefono" inputmode="tel" placeholder="Opcional" />
        </label>
        <label class="campo">
          <span>Contacto</span>
          <input [(ngModel)]="form.contacto" name="contacto" placeholder="Persona o celular" />
        </label>
        <label class="campo campo--ancho">
          <span>Notas</span>
          <textarea [(ngModel)]="form.notas" name="notas" rows="2" placeholder="Qué le compra, días de visita…"></textarea>
        </label>
      </div>

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      <button class="btn primario" type="submit" [disabled]="guardando()" data-tour="prov-guardar">
        {{ guardando() ? 'Guardando…' : 'Guardar proveedor' }}
      </button>
    </form>
  `,
  styles: [
    `
      .form-prov {
        display: grid;
        gap: 1rem;
        padding: 1.15rem 1.2rem 1.25rem;
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.05);
      }
      .form-prov--plano {
        padding: 0;
        background: transparent;
        border: 0;
        border-radius: 0;
        box-shadow: none;
      }
      .form-prov__cabecera h2 {
        margin: 0;
        font-size: 1.35rem;
      }
      .form-prov__cabecera p {
        margin: 0;
        color: var(--muted);
        font-size: 0.92rem;
      }
      .form-prov:not(.form-prov--plano) .form-prov__cabecera p {
        margin-top: 0.35rem;
      }
      .form-prov__campos {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.85rem 0.9rem;
      }
      .campo {
        display: grid;
        gap: 0.35rem;
        font-size: 0.88rem;
        color: var(--muted);
      }
      .campo--ancho {
        grid-column: 1 / -1;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo input,
      .campo textarea {
        width: 100%;
        margin: 0;
        font: inherit;
        color: var(--ink);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        min-height: 2.65rem;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .campo textarea {
        resize: vertical;
        min-height: 4.2rem;
      }
      .campo input:focus,
      .campo textarea:focus {
        outline: none;
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.2);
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
      @media (max-width: 640px) {
        .form-prov__campos {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class FormularioProveedorComponent {
  private readonly api = inject(ApiService);
  private readonly tutorial = inject(TutorialService);
  readonly titulo = input('Nuevo proveedor');
  /** Sin tarjeta propia: para usar dentro de un modal. */
  readonly plano = input(false);
  readonly creado = output<Proveedor>();

  form = { nombre: '', nit: '', telefono: '', contacto: '', notas: '' };
  error = signal('');
  guardando = signal(false);

  guardar() {
    this.error.set('');
    if (!this.form.nombre.trim()) {
      this.error.set('Escriba el nombre del proveedor.');
      return;
    }
    this.guardando.set(true);
    this.api.post<Proveedor>('/api/proveedores', this.form).subscribe({
      next: (p) => {
        this.form = { nombre: '', nit: '', telefono: '', contacto: '', notas: '' };
        this.guardando.set(false);
        this.creado.emit(p);
        this.tutorial.registrarAccion('proveedor-guardado');
      },
      error: (e) => {
        this.guardando.set(false);
        const msg = e?.error?.error;
        this.error.set(typeof msg === 'string' && msg.trim() ? msg : 'No se pudo guardar. Intente de nuevo.');
      },
    });
  }
}
