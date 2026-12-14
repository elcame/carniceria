import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { ApiService } from '../../nucleo/api.service';
import { PagoPersonal, Persona } from '../models/persona';

@Component({
  selector: 'app-historial-pagos',
  standalone: true,
  imports: [CurrencyPipe],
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
              @if (p.tieneDocumento) {
                <a class="link" [href]="'/api/personal/pagos/' + p.id + '/documento'" target="_blank" rel="noopener">
                  Ver
                </a>
              }
            </li>
          }
        </ul>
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
    `,
  ],
})
export class HistorialPagosComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly persona = input.required<Persona>();
  pagos = signal<PagoPersonal[]>([]);
  cargando = signal(true);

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
}
