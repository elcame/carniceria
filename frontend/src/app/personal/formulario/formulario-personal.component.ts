import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../nucleo/api.service';
import { FrecuenciaPago, Persona, RolPersonal } from '../models/persona';

interface SucursalOpcion {
  id: string;
  nombre: string;
}

@Component({
  selector: 'app-formulario-personal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="form" (ngSubmit)="guardar()" data-tour="form-personal">
      <div class="campos">
        <label class="campo">
          <span>Nombre</span>
          <input [(ngModel)]="form.nombre" name="nombre" required placeholder="Nombre completo" />
        </label>
        <label class="campo">
          <span>Teléfono</span>
          <input [(ngModel)]="form.telefono" name="telefono" inputmode="tel" placeholder="Opcional" />
        </label>
        <label class="campo">
          <span>Rol</span>
          <select [(ngModel)]="form.rolId" name="rolId" required>
            <option value="">Seleccione</option>
            @for (r of roles(); track r.id) {
              <option [value]="r.id">{{ r.nombre }}</option>
            }
          </select>
        </label>
        <label class="campo">
          <span>Sucursal</span>
          <select [(ngModel)]="form.sucursalId" name="sucursalId">
            <option value="">Sin asignar</option>
            @for (s of sucursales(); track s.id) {
              <option [value]="s.id">{{ s.nombre }}</option>
            }
          </select>
        </label>
        <label class="campo">
          <span>Ganancia mensual</span>
          <input type="number" min="0" step="1000" [(ngModel)]="form.ganancia" name="ganancia" />
        </label>
        <label class="campo">
          <span>Fecha de ingreso</span>
          <input type="date" [(ngModel)]="form.fechaIngreso" name="fechaIngreso" />
        </label>
        <label class="campo">
          <span>Frecuencia de pago</span>
          <select
            [(ngModel)]="form.frecuenciaPago"
            name="frecuenciaPago"
            (ngModelChange)="onFrecuenciaChange($event)"
          >
            <option value="mensual">Mensual</option>
            <option value="quincenal">Quincenal</option>
          </select>
        </label>
        <label class="campo">
          <span>Día de pago</span>
          <select [(ngModel)]="form.diaPago" name="diaPago">
            @for (d of diasPago(); track d) {
              <option [value]="d">Día {{ d }}</option>
            }
          </select>
          <small>
            @if (form.frecuenciaPago === 'quincenal') {
              Quincenal: se paga ese día y 15 días después (máx. día 15).
            } @else {
              Mensual: se paga ese día de cada mes.
            }
          </small>
        </label>
      </div>

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      <button class="btn primario" type="submit" [disabled]="guardando()">
        {{ guardando() ? 'Guardando…' : inicial() ? 'Guardar cambios' : 'Guardar persona' }}
      </button>
    </form>
  `,
  styles: [
    `
      .form {
        display: grid;
        gap: 1rem;
      }
      .campos {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.8rem;
      }
      .campo {
        display: grid;
        gap: 0.3rem;
        font-size: 0.88rem;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo input,
      .campo select {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        background: #fff;
        min-height: 2.65rem;
      }
      .campo small {
        color: var(--muted);
        line-height: 1.35;
      }
      .aviso-error {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-weight: 600;
        font-size: 0.92rem;
      }
      .btn:disabled {
        opacity: 0.65;
      }
      @media (max-width: 560px) {
        .campos {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class FormularioPersonalComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly roles = input<RolPersonal[]>([]);
  readonly inicial = input<Persona | null>(null);
  readonly guardado = output<Persona>();

  sucursales = signal<SucursalOpcion[]>([]);
  form = {
    nombre: '',
    telefono: '',
    rolId: '',
    sucursalId: '',
    ganancia: 0,
    fechaIngreso: '',
    frecuenciaPago: 'mensual' as FrecuenciaPago,
    diaPago: 1,
  };
  error = signal('');
  guardando = signal(false);

  diasPago(): number[] {
    const max = this.form.frecuenciaPago === 'quincenal' ? 15 : 31;
    return Array.from({ length: max }, (_, i) => i + 1);
  }

  ngOnInit() {
    this.api.get<SucursalOpcion[]>('/api/sucursales').subscribe((s) => this.sucursales.set(s ?? []));
    const p = this.inicial();
    if (p) {
      this.form = {
        nombre: p.nombre,
        telefono: p.telefono ?? '',
        rolId: p.rolId,
        sucursalId: p.sucursalId ?? '',
        ganancia: Number(p.ganancia) || 0,
        fechaIngreso: p.fechaIngreso ? String(p.fechaIngreso).slice(0, 10) : '',
        frecuenciaPago: p.frecuenciaPago === 'quincenal' ? 'quincenal' : 'mensual',
        diaPago: p.diaPago || 1,
      };
      this.ajustarDia();
    }
  }

  onFrecuenciaChange(valor: FrecuenciaPago) {
    this.form.frecuenciaPago = valor;
    this.ajustarDia();
  }

  ajustarDia() {
    const max = this.form.frecuenciaPago === 'quincenal' ? 15 : 31;
    if (Number(this.form.diaPago) > max) this.form.diaPago = max;
    this.form.diaPago = Number(this.form.diaPago) || 1;
  }

  guardar() {
    this.error.set('');
    if (!this.form.nombre.trim() || !this.form.rolId) {
      this.error.set('Nombre y rol son obligatorios.');
      return;
    }
    if (this.roles().length === 0) {
      this.error.set('Cree un rol antes de registrar en nómina.');
      return;
    }
    this.ajustarDia();
    this.guardando.set(true);
    const body = {
      nombre: this.form.nombre.trim(),
      telefono: this.form.telefono.trim(),
      rolId: this.form.rolId,
      sucursalId: this.form.sucursalId || null,
      ganancia: String(this.form.ganancia ?? 0),
      fechaIngreso: this.form.fechaIngreso || null,
      frecuenciaPago: this.form.frecuenciaPago,
      diaPago: Number(this.form.diaPago) || 1,
      activo: true,
    };
    const actual = this.inicial();
    const req = actual
      ? this.api.put<Persona>(`/api/personal/${actual.id}`, body)
      : this.api.post<Persona>('/api/personal', body);

    req.subscribe({
      next: (persona) => {
        this.guardando.set(false);
        this.guardado.emit(persona);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo guardar.');
      },
    });
  }
}
