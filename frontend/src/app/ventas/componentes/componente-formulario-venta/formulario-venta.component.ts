import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { CobradoResult, LineaTicket, MedioPago, PagoDraft, Venta } from '../../models/venta';
import {
  LineasVentaComponent,
  ProductoVentaOpcion,
} from '../componente-linea/lineas-venta.component';
import { PagosVentaComponent } from '../componente-pagos/pagos-venta.component';
import {
  BuscadorOpcionesComponent,
  OpcionBuscador,
} from '../componente-buscador/buscador-opciones.component';

interface ClienteOpcion {
  id: string;
  nombre: string;
  telefono?: string;
  documento?: string;
}

@Component({
  selector: 'app-formulario-venta',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    LineasVentaComponent,
    PagosVentaComponent,
    BuscadorOpcionesComponent,
  ],
  template: `
    <div class="modal-fondo" (click)="onFondoClick($event)" role="presentation">
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-form-venta"
        data-testid="form-venta"
        (click)="$event.stopPropagation()"
      >
        <header class="modal__cabecera">
          <div class="modal__titulo">
            <h2 id="titulo-form-venta">Nueva venta</h2>
            <p>Líneas, cliente y cobro con impresión.</p>
          </div>
          <button
            type="button"
            class="cerrar"
            (click)="cerrado.emit()"
            aria-label="Cerrar"
            [disabled]="cobrando()"
          >
            ×
          </button>
        </header>

        <div class="cuerpo">
          <section class="bloque">
            <h3>Productos</h3>
            <app-lineas-venta
              [productos]="productos()"
              [lineas]="lineas()"
              (lineasChange)="onLineasChange($event)"
            />
          </section>

          <section class="bloque">
            <h3>Cliente</h3>
            <label class="campo">
              <span>Cliente</span>
              <app-buscador-opciones
                [opciones]="opcionesCliente()"
                [valorId]="clienteId"
                [remoto]="true"
                [permitirVacio]="true"
                etiquetaVacio="Sin cliente"
                placeholder="Escriba nombre o documento"
                testId="venta-cliente"
                (valorIdChange)="onClienteChange($event)"
                (consultaChange)="buscarClientes($event)"
              />
            </label>

            @if (!mostrarNuevoCliente()) {
              <button
                type="button"
                class="btn"
                (click)="mostrarNuevoCliente.set(true)"
                data-testid="btn-nuevo-cliente"
              >
                Nuevo cliente
              </button>
            } @else {
              <form class="nuevo-cliente" (ngSubmit)="crearCliente()">
                <label class="campo">
                  <span>Nombre</span>
                  <input
                    [(ngModel)]="nuevoNombre"
                    name="nuevoNombre"
                    required
                    data-testid="cliente-nombre"
                  />
                </label>
                <label class="campo">
                  <span>Teléfono</span>
                  <input [(ngModel)]="nuevoTelefono" name="nuevoTelefono" />
                </label>
                <label class="campo">
                  <span>Documento</span>
                  <input [(ngModel)]="nuevoDocumento" name="nuevoDocumento" />
                </label>
                <div class="nuevo-cliente__acciones">
                  <button
                    type="button"
                    class="btn"
                    (click)="cancelarNuevoCliente()"
                    [disabled]="creandoCliente()"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    class="btn primario"
                    [disabled]="creandoCliente() || !nuevoNombre.trim()"
                  >
                    {{ creandoCliente() ? 'Guardando…' : 'Guardar cliente' }}
                  </button>
                </div>
              </form>
            }

            @if (saldoProyectado() > 0 && !clienteId) {
              <p class="aviso-warn" role="status">
                Hay saldo pendiente: seleccione o cree un cliente para cobrar a crédito.
              </p>
            }
          </section>

          <section class="bloque">
            <h3>Pagos</h3>
            <app-pagos-venta
              #pagosCmp
              [pagos]="pagos()"
              [total]="total()"
              (pagosChange)="onPagosChange($event)"
            />
          </section>

          @if (aviso()) {
            <p class="aviso-ok" role="status">{{ aviso() }}</p>
          }
          @if (error()) {
            <p class="aviso-error" role="alert">{{ error() }}</p>
          }
        </div>

        <div class="acciones">
          <div class="acciones__resumen">
            <span>Total {{ total() | number: '1.0-0' }}</span>
            <span>Al cobrar {{ total() | number: '1.0-0' }}</span>
            <span>Medio: {{ etiquetaMedio() }}</span>
          </div>
          <div class="acciones__botones">
            <button
              class="btn"
              type="button"
              (click)="cerrado.emit()"
              [disabled]="cobrando()"
            >
              Cancelar
            </button>
            <button
              class="btn"
              type="button"
              data-testid="btn-credito"
              (click)="cobrar('credito')"
              [disabled]="!puedeCobrar() || cobrando()"
            >
              Crédito
            </button>
            <button
              class="btn primario"
              type="button"
              data-testid="btn-cobrar"
              (click)="cobrar('contado')"
              [disabled]="!puedeCobrar() || !!pagosCmp.error() || cobrando()"
            >
              {{ cobrando() ? 'Cobrando…' : 'Cobrar e imprimir' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        z-index: 40;
        overflow: auto;
      }
      .modal {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: min(40rem, calc(100vw - 1.5rem));
        max-height: min(96vh, 900px);
        overflow: hidden;
        background: var(--paper);
        border-radius: 12px;
        padding: 0;
        display: flex;
        flex-direction: column;
        border: 1px solid var(--line);
        box-shadow: 0 22px 48px rgba(26, 12, 9, 0.26);
      }
      .modal__cabecera {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.7rem 0.9rem;
        border-bottom: 1px solid var(--line);
        flex-shrink: 0;
      }
      .modal__titulo h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 650;
      }
      .modal__titulo p {
        margin: 0.2rem 0 0;
        font-size: 0.82rem;
        color: var(--muted);
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.4rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
        padding: 0.1rem 0.3rem;
      }
      .cerrar:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .cuerpo {
        padding: 0.75rem 0.9rem;
        display: grid;
        gap: 1rem;
        overflow: auto;
        flex: 1;
        min-height: 0;
      }
      .bloque {
        display: grid;
        gap: 0.65rem;
      }
      .bloque h3 {
        margin: 0;
        font-size: 0.78rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 650;
      }
      .campo {
        display: grid;
        gap: 0.3rem;
        font-size: 0.88rem;
        min-width: 0;
        margin: 0;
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
        width: 100%;
        box-sizing: border-box;
      }
      .nuevo-cliente {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.65rem;
        align-items: end;
      }
      .nuevo-cliente__acciones {
        grid-column: 1 / -1;
        display: flex;
        justify-content: flex-end;
        gap: 0.45rem;
      }
      .btn {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 1rem;
        background: #fff;
        cursor: pointer;
        font-weight: 600;
        min-height: 2.65rem;
        justify-self: start;
      }
      .btn:hover:not(:disabled) {
        background: rgba(139, 30, 24, 0.05);
      }
      .btn.primario {
        background: #8b1e18;
        border-color: #8b1e18;
        color: #fff;
      }
      .btn.primario:hover:not(:disabled) {
        background: #751912;
      }
      .btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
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
      .aviso-warn {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(160, 110, 40, 0.35);
        background: rgba(196, 140, 48, 0.1);
        color: #7a4e12;
        font-weight: 600;
        font-size: 0.92rem;
      }
      .aviso-ok {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(60, 120, 70, 0.28);
        background: rgba(60, 120, 70, 0.08);
        color: #2f6b3a;
        font-weight: 600;
        font-size: 0.92rem;
      }
      .acciones {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.65rem;
        padding: 0.65rem 0.9rem;
        border-top: 1px solid var(--line);
        flex-shrink: 0;
        background: rgba(247, 241, 232, 0.55);
      }
      .acciones__resumen {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        font-size: 0.88rem;
        font-variant-numeric: tabular-nums;
        color: var(--muted);
        font-weight: 600;
      }
      .acciones__botones {
        display: flex;
        gap: 0.45rem;
        margin-left: auto;
      }
      .acciones .btn {
        min-height: 2.25rem;
        padding: 0.4rem 0.95rem;
        font-size: 0.9rem;
      }
      @media (max-width: 720px) {
        .nuevo-cliente {
          grid-template-columns: 1fr;
        }
        .modal {
          position: relative;
          top: auto;
          left: auto;
          transform: none;
          width: 100%;
          max-width: 40rem;
          margin: 0.75rem auto;
          max-height: none;
        }
        .modal-fondo {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          padding: 0.75rem;
        }
        .acciones {
          flex-direction: column;
          align-items: stretch;
        }
        .acciones__botones {
          margin-left: 0;
          justify-content: flex-end;
        }
      }
    `,
  ],
})
export class FormularioVentaComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly pagosCmp = viewChild<PagosVentaComponent>('pagosCmp');

  readonly productos = input<ProductoVentaOpcion[]>([]);
  readonly cerrado = output<void>();
  readonly cobrado = output<CobradoResult>();

  readonly lineas = signal<LineaTicket[]>([]);
  readonly pagos = signal<PagoDraft[]>([]);
  readonly clientes = signal<ClienteOpcion[]>([]);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly cobrando = signal(false);
  readonly creandoCliente = signal(false);
  readonly mostrarNuevoCliente = signal(false);

  clienteId = '';
  nuevoNombre = '';
  nuevoTelefono = '';
  nuevoDocumento = '';
  private busquedaTimer: ReturnType<typeof setTimeout> | null = null;

  readonly opcionesCliente = computed<OpcionBuscador[]>(() =>
    this.clientes().map((c) => ({
      id: c.id,
      etiqueta: c.nombre,
      detalle: (c.documento ?? '').trim() || undefined,
    })),
  );

  readonly total = computed(() =>
    this.lineas().reduce((acc, l) => acc + Number(l.cantidad) * Number(l.precioUnitario), 0),
  );
  readonly pagado = computed(() =>
    this.pagos().reduce((acc, p) => acc + (Number(p.monto) || 0), 0),
  );
  readonly saldoProyectado = computed(() => Math.max(0, this.total() - this.pagado()));
  readonly puedeCobrar = computed(() => {
    if (this.cobrando()) return false;
    if (this.lineas().length === 0) return false;
    return this.total() > 0;
  });

  etiquetaMedio(): string {
    const medio = (this.pagos()[0]?.medio || 'efectivo') as MedioPago;
    if (medio === 'nequi') return 'Nequi';
    if (medio === 'transferencia') return 'Transferencia';
    return 'Efectivo';
  }

  ngOnInit() {
    this.buscarClientes('');
  }

  onClienteChange(id: string) {
    this.clienteId = id;
    this.error.set('');
  }

  onFondoClick(ev: MouseEvent) {
    if (this.cobrando()) return;
    if (ev.target === ev.currentTarget) this.cerrado.emit();
  }

  onLineasChange(lineas: LineaTicket[]) {
    this.lineas.set(lineas);
    this.error.set('');
  }

  onPagosChange(pagos: PagoDraft[]) {
    this.pagos.set(pagos);
    this.error.set('');
  }

  buscarClientes(q: string) {
    if (this.busquedaTimer) clearTimeout(this.busquedaTimer);
    this.busquedaTimer = setTimeout(() => {
      const consulta = (q ?? '').trim();
      this.api
        .get<ClienteOpcion[]>(`/api/clientes?q=${encodeURIComponent(consulta)}`)
        .subscribe({
          next: (lista) => this.clientes.set(lista ?? []),
          error: () => this.clientes.set([]),
        });
    }, 200);
  }

  cancelarNuevoCliente() {
    this.mostrarNuevoCliente.set(false);
    this.nuevoNombre = '';
    this.nuevoTelefono = '';
    this.nuevoDocumento = '';
  }

  crearCliente() {
    const nombre = this.nuevoNombre.trim();
    if (!nombre || this.creandoCliente()) return;
    this.creandoCliente.set(true);
    this.error.set('');
    this.api
      .post<ClienteOpcion>('/api/clientes', {
        nombre,
        telefono: this.nuevoTelefono.trim(),
        documento: this.nuevoDocumento.trim(),
      })
      .subscribe({
        next: (c) => {
          this.creandoCliente.set(false);
          this.clientes.set([c, ...this.clientes().filter((x) => x.id !== c.id)]);
          this.clienteId = c.id;
          this.cancelarNuevoCliente();
        },
        error: (e) => {
          this.creandoCliente.set(false);
          const msg = e?.error?.error;
          this.error.set(
            typeof msg === 'string' && msg.trim() ? msg : 'No se pudo crear el cliente',
          );
        },
      });
  }

  cobrar(modo: 'contado' | 'credito') {
    if (this.cobrando()) return;

    const lineas = this.lineas();
    const total = lineas.reduce(
      (acc, l) => acc + Number(l.cantidad) * Number(l.precioUnitario),
      0,
    );
    const clienteId = this.clienteId.trim() || null;
    const medio = (this.pagos()[0]?.medio || this.pagosCmp()?.medio() || 'efectivo') as MedioPago;
    const conSaldo = modo === 'credito';
    const pagos: PagoDraft[] =
      modo === 'contado' && total > 0 ? [{ medio, monto: total }] : [];

    this.error.set('');
    this.aviso.set('');

    if (!lineas.length) {
      this.error.set('Agregue al menos una línea');
      return;
    }
    if (total <= 0) {
      this.error.set('El total debe ser mayor a 0');
      return;
    }
    if (conSaldo && !clienteId) {
      this.error.set('Seleccione un cliente para guardar a crédito');
      return;
    }

    this.cobrando.set(true);
    this.api
      .post<Venta>('/api/ventas', {
        items: lineas.map((l) => ({
          productoId: l.productoId,
          cantidad: String(l.cantidad),
          precioUnitario: String(l.precioUnitario),
        })),
        clienteId,
        conSaldo,
      })
      .subscribe({
        next: (v) => {
          const finish = () => {
            this.api.post(`/api/impresion/imprimir/${v.id}`, {}).subscribe({
              next: () => {
                this.cobrando.set(false);
                this.cobrado.emit({
                  ok: true,
                  aviso: conSaldo ? 'Venta a crédito registrada' : undefined,
                });
              },
              error: () => {
                this.cobrando.set(false);
                this.cobrado.emit({
                  ok: true,
                  aviso: conSaldo
                    ? 'Venta a crédito registrada; revise la impresora'
                    : 'Venta registrada; revise la impresora',
                });
              },
            });
          };

          if (!pagos.length) {
            finish();
            return;
          }

          this.api
            .post(`/api/ventas/${v.id}/pagos`, {
              pagos: pagos.map((p) => ({ medio: p.medio, monto: String(p.monto) })),
            })
            .subscribe({
              next: () => finish(),
              error: (e) => {
                this.cobrando.set(false);
                const msg = e?.error?.error;
                const aviso =
                  typeof msg === 'string' && msg.trim()
                    ? msg
                    : 'Venta creada; no se registraron los pagos';
                this.cobrado.emit({ ok: false, aviso });
              },
            });
        },
        error: (e) => {
          this.cobrando.set(false);
          const msg = e?.error?.error;
          this.error.set(
            typeof msg === 'string' && msg.trim() ? msg : 'No se pudo cobrar',
          );
        },
      });
  }
}
