import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { ComprasClienteComponent } from './componentes/componente-compras/compras-cliente.component';
import { FormularioAbonoComponent } from './componentes/componente-abono/formulario-abono.component';
import { FormularioClienteComponent } from './componentes/componente-formulario/formulario-cliente.component';
import { ListadoClientesComponent } from './componentes/componente-lista/listado-clientes.component';
import { Cliente, CompraCliente } from './models/cliente';

@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [ListadoClientesComponent, ComprasClienteComponent, FormularioClienteComponent, FormularioAbonoComponent],
  template: `
    <section class="page" data-tour="pagina-clientes">
      <header class="cli__intro">
        <div>
          <h1>Clientes</h1>
          <p>Quién está al día, quién está debiendo y las compras de cada persona.</p>
        </div>
        <button type="button" class="btn primario" (click)="modal.set(true)">Nuevo cliente</button>
      </header>

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      <app-listado-clientes
        class="deudas"
        titulo="Por cobrar"
        [soloDeuda]="true"
        [clientes]="clientes()"
        [seleccionadoId]="seleccionado()?.id ?? null"
        (ver)="ver($event)"
        (abonar)="abrirAbono($event)"
      />

      <div class="cli__paneles">
        <app-listado-clientes
          titulo="Clientes"
          [clientes]="clientes()"
          [seleccionadoId]="seleccionado()?.id ?? null"
          (ver)="ver($event)"
          (abonar)="abrirAbono($event)"
        />
        <app-compras-cliente
          [cliente]="seleccionado()"
          [compras]="compras()"
          (abonar)="abrirAbonoCompra($event)"
        />
      </div>

      @if (modal()) {
        <div class="modal-fondo" (click)="modal.set(false)" role="presentation">
          <div
            class="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-nuevo-cliente"
            (click)="$event.stopPropagation()"
          >
            <header class="modal__cabecera">
              <h2 id="titulo-nuevo-cliente">Nuevo cliente</h2>
              <button type="button" class="cerrar" (click)="modal.set(false)" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-cliente (creado)="onCreado()" />
          </div>
        </div>
      }

      @if (abono(); as a) {
        <div class="modal-fondo" (click)="abono.set(null)" role="presentation">
          <div
            class="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-abono"
            (click)="$event.stopPropagation()"
          >
            <header class="modal__cabecera">
              <h2 id="titulo-abono">Abonar</h2>
              <button type="button" class="cerrar" (click)="abono.set(null)" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-abono
              [cliente]="a.cliente"
              [saldo]="a.saldo"
              [ventaId]="a.ventaId"
              [consecutivo]="a.consecutivo"
              (cerrado)="abono.set(null)"
              (pagado)="onAbonado()"
            />
          </div>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .cli__intro {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem 1.5rem;
        flex-wrap: wrap;
        margin-bottom: 1.1rem;
      }
      .cli__intro h1 {
        margin: 0;
        font-size: clamp(1.75rem, 2.2vw, 2.1rem);
      }
      .cli__intro p {
        margin: 0.45rem 0 0;
        color: var(--muted);
        max-width: 40rem;
        line-height: 1.45;
      }
      .cli__intro .btn {
        min-height: 2.65rem;
        padding: 0.65rem 1.15rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .deudas {
        display: block;
        margin-bottom: 1rem;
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
      .cli__paneles {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        gap: 1rem;
        align-items: start;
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
        width: min(440px, 100%);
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
      @media (max-width: 900px) {
        .cli__paneles {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ClientesComponent implements OnInit {
  private readonly api = inject(ApiService);
  clientes = signal<Cliente[]>([]);
  compras = signal<CompraCliente[]>([]);
  seleccionado = signal<Cliente | null>(null);
  modal = signal(false);
  abono = signal<{
    cliente: Cliente;
    ventaId: string | null;
    consecutivo: number | null;
    saldo: number;
  } | null>(null);
  error = signal('');

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<Cliente[]>('/api/clientes').subscribe({
      next: (c) => {
        const lista = c ?? [];
        this.clientes.set(lista);
        const actual = this.seleccionado();
        if (!actual) return;
        const fresco = lista.find((x) => x.id === actual.id) ?? null;
        this.seleccionado.set(fresco);
        if (fresco) this.ver(fresco);
        else this.compras.set([]);
      },
      error: (e) => this.error.set(e?.error?.error ?? 'No se pudieron cargar los clientes'),
    });
  }

  ver(cliente: Cliente) {
    this.error.set('');
    this.seleccionado.set(cliente);
    this.compras.set([]);
    this.api.get<CompraCliente[]>(`/api/clientes/${cliente.id}/compras`).subscribe({
      next: (c) => this.compras.set(c ?? []),
      error: (e) => this.error.set(e?.error?.error ?? 'No se pudieron cargar las compras'),
    });
  }

  onCreado() {
    this.modal.set(false);
    this.cargar();
  }

  abrirAbono(cliente: Cliente) {
    this.abono.set({
      cliente,
      ventaId: null,
      consecutivo: null,
      saldo: this.numero(cliente.saldo),
    });
  }

  abrirAbonoCompra(compra: CompraCliente) {
    const cliente = this.seleccionado();
    if (!cliente) return;
    this.abono.set({
      cliente,
      ventaId: compra.ventaId,
      consecutivo: compra.consecutivo,
      saldo: this.numero(compra.saldo),
    });
  }

  onAbonado() {
    const cliente = this.abono()?.cliente ?? null;
    this.abono.set(null);
    if (cliente) this.seleccionado.set(cliente);
    this.cargar();
  }

  private numero(valor: string | number | null | undefined) {
    const n = Number(valor ?? 0);
    return Number.isFinite(n) ? n : 0;
  }
}
