import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { CartasResumenVentasComponent } from './componentes/componente-cartas-resumen/cartas-resumen-ventas.component';
import { FormularioVentaComponent } from './componentes/componente-formulario-venta/formulario-venta.component';
import { ListadoVentasComponent } from './componentes/componente-lista/listado-ventas.component';
import { ProductoVentaOpcion } from './componentes/componente-linea/lineas-venta.component';
import { CobradoResult, ListadoVentasDia, ResumenVentasDia, Venta } from './models/venta';

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [ListadoVentasComponent, FormularioVentaComponent, CartasResumenVentasComponent],
  template: `
    <section class="page" data-testid="pagina-ventas">
      <header class="ven__intro">
        <div>
          <h1>Ventas del día</h1>
          <p>Cobro por kilo o unidad, con medios de pago y saldo a cliente.</p>
        </div>
        <button type="button" class="btn primario" data-testid="btn-nueva-venta" data-tour="btn-nueva-venta" (click)="modal.set(true)">
          Nueva venta
        </button>
      </header>

      <app-cartas-resumen-ventas [resumen]="resumen()" />

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }
      @if (mensaje()) {
        <p class="ok">{{ mensaje() }}</p>
      }

      <app-listado-ventas
        [ventas]="ventas()"
        (anular)="anular($event)"
        (reimprimir)="reimprimir($event)"
      />

      @if (modal()) {
        <app-formulario-venta
          [productos]="productos()"
          (cerrado)="modal.set(false)"
          (cobrado)="onCobrado($event)"
        />
      }
    </section>
  `,
  styles: [
    `
      .ven__intro {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      .ven__intro h1 {
        margin: 0;
      }
      .ven__intro p {
        margin: 0.4rem 0 0;
        color: var(--muted);
        max-width: 38rem;
      }
      .aviso-error {
        margin: 0 0 0.85rem;
        padding: 0.55rem 0.75rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.9rem;
        font-weight: 600;
      }
    `,
  ],
})
export class VentasComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly productos = signal<ProductoVentaOpcion[]>([]);
  readonly ventas = signal<Venta[]>([]);
  readonly resumen = signal<ResumenVentasDia | null>(null);
  readonly modal = signal(false);
  readonly mensaje = signal('');
  readonly error = signal('');

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<ProductoVentaOpcion[]>('/api/existencias').subscribe((p) => this.productos.set(p));
    this.api.get<ListadoVentasDia>('/api/ventas').subscribe({
      next: (r) => {
        this.ventas.set(r?.ventas ?? []);
        this.resumen.set(
          r?.resumen ?? { efectivo: 0, transferencias: 0, total: 0, cantidadVentas: 0 },
        );
      },
      error: (e) => this.error.set(e.error?.error ?? 'No se pudieron cargar las ventas'),
    });
  }

  onCobrado(result: CobradoResult) {
    this.modal.set(false);
    if (result.ok) {
      this.error.set('');
      this.mensaje.set(result.aviso?.trim() || 'Venta registrada');
    } else {
      this.mensaje.set('');
      this.error.set(
        result.aviso?.trim() || 'Venta creada; no se registraron los pagos',
      );
    }
    this.cargar();
  }

  anular(id: string) {
    const motivo = prompt('Motivo de anulación');
    if (!motivo) return;
    this.error.set('');
    this.api.post(`/api/ventas/${id}/anular`, { motivo }).subscribe({
      next: () => {
        this.mensaje.set('');
        this.cargar();
      },
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo anular'),
    });
  }

  reimprimir(id: string) {
    this.error.set('');
    this.api.post(`/api/impresion/imprimir/${id}`, {}).subscribe({
      next: () => this.mensaje.set('Reimpreso'),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo imprimir'),
    });
  }
}
