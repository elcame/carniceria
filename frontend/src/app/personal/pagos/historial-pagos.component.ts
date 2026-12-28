import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../../nucleo/api.service';
import { PagoPersonal, Persona } from '../models/persona';
import { ConfirmacionEliminarPagoComponent } from './confirmacion-eliminar/confirmacion-eliminar-pago.component';

@Component({
  selector: 'app-historial-pagos',
  standalone: true,
  imports: [CurrencyPipe, ConfirmacionEliminarPagoComponent],
  template: `
    <div class="hist">
      <p class="intro">Historial de {{ persona().nombre }}</p>
      @if (cargando()) {
        <p class="muted">Cargando…</p>
      } @else if (pagos().length === 0) {
        <p class="muted">Aún no hay pagos registrados.</p>
      } @else {
        <ul>
          @for (p of pagos(); track p.id) {
            <li>
              <div>
                <strong>{{ p.monto | currency: 'COP':'symbol-narrow':'1.0-0' }}</strong>
                <span>{{ p.fechaPago }} · {{ p.periodoEtiqueta || 'Pago' }}</span>
                @if (p.nota) {
                  <em>{{ p.nota }}</em>
                }
              </div>
              <div class="acciones">
                @if (p.tieneDocumento) {
                  <a class="link" [href]="'/api/personal/pagos/' + p.id + '/documento'" target="_blank" rel="noopener">
                    Ver
                  </a>
                }
                <button type="button" class="link" (click)="pedirEliminar(p)">Eliminar</button>
              </div>
            </li>
          }
        </ul>
      }
      @if (pagoAEliminar(); as pago) {
        <app-confirmacion-eliminar-pago
          [persona]="persona()"
          [pago]="pago"
          (cancelado)="pagoAEliminar.set(null)"
          (eliminado)="onEliminado()"
        />
      }
    </div>
  `,
  styles: [
    `
      .intro {
        margin: 0 0 0.75rem;
        font-weight: 600;
      }
      .muted {
        color: var(--muted);
        margin: 0;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.55rem;
      }
      li {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        align-items: flex-start;
        padding: 0.7rem 0;
        border-bottom: 1px solid rgba(217, 203, 189, 0.7);
      }
      li:last-child {
        border-bottom: 0;
      }
      li div {
        display: grid;
        gap: 0.2rem;
      }
      li span {
        color: var(--muted);
        font-size: 0.88rem;
      }
      li em {
        font-style: normal;
        font-size: 0.85rem;
        color: #5a4338;
      }
      .acciones {
        display: flex;
        gap: 0.75rem;
        align-items: center;
        flex-shrink: 0;
      }
      .acciones .link:disabled {
        opacity: 0.6;
      }
    `,
  ],
})
export class HistorialPagosComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly persona = input.required<Persona>();
  readonly eliminado = output<void>();
  pagos = signal<PagoPersonal[]>([]);
  cargando = signal(true);
  pagoAEliminar = signal<PagoPersonal | null>(null);

  ngOnInit() {
    this.api.get<PagoPersonal[]>(`/api/personal/${this.persona().id}/pagos`).subscribe({
      next: (lista) => {
        this.pagos.set(lista ?? []);
        this.cargando.set(false);
      },
      error: () => {
        this.pagos.set([]);
        this.cargando.set(false);
      },
    });
  }

  pedirEliminar(p: PagoPersonal) {
    this.pagoAEliminar.set(p);
  }

  onEliminado() {
    const id = this.pagoAEliminar()?.id;
    this.pagoAEliminar.set(null);
    if (!id) return;
    this.pagos.update((lista) => lista.filter((x) => x.id !== id));
    this.eliminado.emit();
  }
}
