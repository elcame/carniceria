import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../nucleo/api.service';
import { PagoPersonal, Persona } from '../models/persona';

@Component({
  selector: 'app-formulario-pago',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  template: `
    <form class="form" (ngSubmit)="guardar()">
      <p class="resumen">
        Pago a <strong>{{ persona().nombre }}</strong>
        ({{ persona().rolNombre }}) por el periodo
        <strong>{{ persona().etiquetaProximo || persona().proximoPago }}</strong>.
        Sugerido:
        {{ persona().montoSugerido | currency: 'COP':'symbol-narrow':'1.0-0' }}.
        La fecha es el día en que entrega el dinero; no cambia el periodo.
      </p>
      <div class="campos">
        <label class="campo">
          <span>Monto</span>
          <input type="number" min="0" step="1000" [(ngModel)]="form.monto" name="monto" required />
        </label>
        <label class="campo">
          <span>Fecha de pago</span>
          <input type="date" [(ngModel)]="form.fechaPago" name="fechaPago" required />
        </label>
        <label class="campo campo--ancho">
          <span>Nota</span>
          <input [(ngModel)]="form.nota" name="nota" placeholder="Opcional" />
        </label>
        <label class="campo campo--ancho">
          <span>Comprobante (imagen o PDF, opcional)</span>
          <input type="file" accept="image/*,.pdf,application/pdf" (change)="onArchivo($event)" />
          @if (archivoNombre()) {
            <small>{{ archivoNombre() }}</small>
          }
        </label>
      </div>
      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      <button class="btn primario" type="submit" [disabled]="guardando()">
        {{ guardando() ? 'Registrando…' : 'Registrar pago' }}
      </button>
    </form>
  `,
  styles: [
    `
      .form {
        display: grid;
        gap: 1rem;
      }
      .resumen {
        margin: 0;
        color: var(--muted);
        font-size: 0.95rem;
        line-height: 1.4;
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
      .campo--ancho {
        grid-column: 1 / -1;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo input {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        background: #fff;
        min-height: 2.65rem;
      }
      .campo small {
        color: var(--muted);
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
export class FormularioPagoComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly persona = input.required<Persona>();
  readonly registrado = output<PagoPersonal>();

  form = {
    monto: 0,
    fechaPago: new Date().toISOString().slice(0, 10),
    nota: '',
  };
  archivo: File | null = null;
  archivoNombre = signal('');
  error = signal('');
  guardando = signal(false);

  ngOnInit() {
    this.form.monto = Number(this.persona().montoSugerido) || 0;
  }

  onArchivo(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.archivo = file;
    this.archivoNombre.set(file?.name ?? '');
  }

  guardar() {
    this.error.set('');
    if (this.form.monto < 0 || !this.form.fechaPago) {
      this.error.set('Indique monto y fecha.');
      return;
    }
    this.guardando.set(true);
    const id = this.persona().id;
    this.api
      .post<PagoPersonal>(`/api/personal/${id}/pagos`, {
        monto: String(this.form.monto),
        fechaPago: this.form.fechaPago,
        nota: this.form.nota.trim(),
        periodo: this.persona().proximoPago ?? '',
      })
      .subscribe({
        next: (pago) => this.subirSiHay(pago),
        error: (e) => {
          this.guardando.set(false);
          this.error.set(e?.error?.error ?? 'No se pudo registrar el pago.');
        },
      });
  }

  private subirSiHay(pago: PagoPersonal) {
    if (!this.archivo) {
      this.guardando.set(false);
      this.registrado.emit(pago);
      return;
    }
    const fd = new FormData();
    fd.append('archivo', this.archivo);
    this.api.postFormulario<PagoPersonal>(`/api/personal/pagos/${pago.id}/documento`, fd).subscribe({
      next: (p) => {
        this.guardando.set(false);
        this.registrado.emit(p);
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e?.error?.error ?? 'Pago guardado, pero el archivo falló.');
        this.registrado.emit(pago);
      },
    });
  }
}
