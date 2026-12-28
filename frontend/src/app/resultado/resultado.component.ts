import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthService } from '../nucleo/auth.service';
import { PermisosService } from '../nucleo/permisos.service';
import { ApiService } from '../nucleo/api.service';
import { CartasResultadoComponent } from './componentes/componente-cartas/cartas-resultado.component';
import { FiltrosResultadoComponent } from './componentes/componente-filtros/filtros-resultado.component';
import { FormularioGastoComponent } from './componentes/componente-formulario-gasto/formulario-gasto.component';
import { ListadoDiasComponent } from './componentes/componente-lista-dias/listado-dias.component';
import { ListadoGastosComponent } from './componentes/componente-lista-gastos/listado-gastos.component';
import { Gasto, PeriodoResultado, ResumenResultado, SucursalOpcion } from './models/resultado';

@Component({
  selector: 'app-resultado',
  standalone: true,
  imports: [
    FiltrosResultadoComponent,
    CartasResultadoComponent,
    ListadoDiasComponent,
    ListadoGastosComponent,
    FormularioGastoComponent,
  ],
  template: `
    <section class="page" data-tour="pagina-resultado">
      <header class="res__intro">
        <div>
          <h1>Resultado</h1>
          <p>
            @if (permisos.modificar('resultado')) {
              Ventas, costo de lo vendido y gastos del periodo. Lo que queda es el resultado.
            } @else {
              Gastos de la sucursal en el periodo.
            }
          </p>
        </div>
        <button type="button" class="btn primario" (click)="modal.set(true)">Nuevo gasto</button>
      </header>

      <app-filtros-resultado
        [periodo]="periodo()"
        [sucursales]="permisos.modificar('resultado') ? sucursales() : []"
        (periodoChange)="periodo.set($event)"
        (consultar)="cargar()"
      />

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      @if (permisos.modificar('resultado')) {
        <app-cartas-resultado [resumen]="resumen()" />
        <app-listado-dias [dias]="resumen()?.dias ?? []" [sucursalId]="periodo().sucursalId" />
      }

      <app-listado-gastos [gastos]="gastos()" />

      @if (modal()) {
        <div class="modal-fondo" (click)="modal.set(false)" role="presentation">
          <div
            class="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-nuevo-gasto"
            (click)="$event.stopPropagation()"
          >
            <header class="modal__cabecera">
              <h2 id="titulo-nuevo-gasto">Nuevo gasto</h2>
              <button type="button" class="cerrar" (click)="modal.set(false)" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-gasto (creado)="onGastoCreado()" />
          </div>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .res__intro {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem 1.5rem;
        flex-wrap: wrap;
        margin-bottom: 1.1rem;
      }
      .res__intro h1 {
        margin: 0;
        font-size: clamp(1.75rem, 2.2vw, 2.1rem);
      }
      .res__intro p {
        margin: 0.45rem 0 0;
        color: var(--muted);
        max-width: 40rem;
        line-height: 1.45;
      }
      .res__intro .btn {
        min-height: 2.65rem;
        padding: 0.65rem 1.15rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .aviso-error {
        margin: 0 0 0.9rem;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-weight: 600;
      }
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        display: grid;
        place-items: center;
        padding: 1rem;
        z-index: 40;
      }
      .modal {
        width: min(460px, 100%);
        background: var(--paper);
        border-radius: 16px;
        padding: 1.15rem 1.25rem 1.3rem;
        display: grid;
        gap: 1rem;
        border: 1px solid var(--line);
        box-shadow: 0 28px 56px rgba(26, 12, 9, 0.28);
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .modal__cabecera h2 {
        margin: 0;
        font-size: 1.3rem;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.55rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
      }
    `,
  ],
})
export class ResultadoComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly permisos = inject(PermisosService);

  sucursales = signal<SucursalOpcion[]>([]);
  resumen = signal<ResumenResultado | null>(null);
  gastos = signal<Gasto[]>([]);
  periodo = signal<PeriodoResultado>({ desde: inicioMes(), hasta: fechaHoy(), sucursalId: '' });
  modal = signal(false);
  error = signal('');

  ngOnInit() {
    this.permisos.cargar().subscribe({
      next: () => this.preparar(),
      error: () => this.preparar(),
    });
  }

  private preparar() {
    if (this.permisos.modificar('resultado')) {
      this.api.get<SucursalOpcion[]>('/api/sucursales').subscribe({
        next: (s) => this.sucursales.set(s ?? []),
        error: () => this.sucursales.set([]),
      });
    }
    this.cargar();
  }

  cargar() {
    this.error.set('');
    const p = this.periodo();
    if (p.desde && p.hasta && p.desde > p.hasta) {
      this.error.set('La fecha desde no puede ser posterior a hasta.');
      return;
    }
    if (this.permisos.modificar('resultado')) {
      const params = new URLSearchParams();
      if (p.desde) params.set('desde', p.desde);
      if (p.hasta) params.set('hasta', p.hasta);
      if (p.sucursalId) params.set('sucursalId', p.sucursalId);
      this.api.get<ResumenResultado>(`/api/resultado?${params}`).subscribe({
        next: (r) => this.resumen.set(r),
        error: (e) => this.error.set(e?.error?.error ?? 'No se pudo calcular el resultado'),
      });
    }
    const gastosParams = new URLSearchParams();
    if (p.desde) gastosParams.set('desde', p.desde);
    if (p.hasta) gastosParams.set('hasta', p.hasta);
    const sucursal = this.permisos.modificar('resultado') ? p.sucursalId : this.auth.sesion()?.sucursalActiva ?? '';
    if (sucursal) gastosParams.set('sucursalId', sucursal);
    this.api.get<Gasto[]>(`/api/gastos?${gastosParams}`).subscribe({
      next: (g) => this.gastos.set(g ?? []),
      error: (e) => this.error.set(e?.error?.error ?? 'No se pudieron cargar los gastos'),
    });
  }

  onGastoCreado() {
    this.modal.set(false);
    this.cargar();
  }
}

function fechaHoy() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function inicioMes() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-01`;
}
