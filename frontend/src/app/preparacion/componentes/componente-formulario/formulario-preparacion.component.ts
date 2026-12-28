import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { ExistenciaPreparacion, InsumoBorrador, PreparacionDetalle, ResultadoBorrador } from '../../models/preparacion';

@Component({
  selector: 'app-formulario-preparacion',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <div class="modal-fondo" (click)="cerrado.emit()" role="presentation">
      <form
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-preparacion"
        data-tour="form-preparacion"
        (ngSubmit)="guardar()"
        (click)="$event.stopPropagation()"
      >
        <header class="modal__cabecera">
          <h2 id="titulo-preparacion">{{ edicion() ? 'Editar preparación' : 'Nueva preparación' }}</h2>
          <button type="button" class="cerrar" (click)="cerrado.emit()" aria-label="Cerrar" [disabled]="guardando()">
            ×
          </button>
        </header>

        <div class="modal__cuerpo">
        <div class="bloque">
          <h3>Insumos</h3>
          <div class="campos">
            <label class="campo campo--ancho">
              <span>Corte</span>
              <select [ngModel]="insumoProducto" (ngModelChange)="elegirInsumo($event)" name="insumoProducto">
                <option value="">Seleccione</option>
                @for (p of paraPreparar(); track p.productoId) {
                  <option [value]="p.productoId">{{ p.nombre }} ({{ p.cantidad | number: '1.0-1' }} kg)</option>
                }
              </select>
            </label>
            <label class="campo">
              <span>Peso que entra</span>
              <input
                type="number"
                step="0.001"
                min="0"
                [max]="insumoProducto ? pesoDisponible(insumoProducto) : null"
                [ngModel]="insumoPeso"
                (ngModelChange)="cambiarInsumoPeso($event)"
                name="insumoPeso"
              />
            </label>
            <div class="campo campo--boton">
              <button class="btn" type="button" (click)="addInsumo()">Agregar insumo</button>
            </div>
          </div>
          @if (paraPreparar().length === 0) {
            <p class="vacio">No hay productos para preparar con peso. Márquelos en inventario.</p>
          }
          @if (insumos().length === 0) {
            <p class="vacio">Todavía no hay cortes en esta preparación.</p>
          } @else {
            <ul class="elegidos">
              @for (i of insumos(); track $index) {
                <li>
                  <span class="elegido__estado">Seleccionado</span>
                  <strong>{{ nombre(i.productoId) }}</strong>
                  <span class="elegido__peso">{{ i.peso | number: '1.0-1' }} kg</span>
                  <button type="button" class="link" (click)="quitarInsumo($index)">Quitar</button>
                </li>
              }
            </ul>
          }
        </div>

        <div class="bloque">
          <div class="bloque__cabecera">
            <h3>Resultado</h3>
            <button type="button" class="btn" (click)="agregarProducto()">Agregar producto</button>
          </div>
          <div class="resultados">
            @for (r of resultados(); track $index) {
              <div class="resultado">
                <div class="campos">
                  @if (r.nuevo) {
                    <label class="campo">
                      <span>Nombre</span>
                      <input
                        [ngModel]="r.nombre"
                        (ngModelChange)="editarResultado($index, { nombre: $event })"
                        [name]="'resNombre' + $index"
                        placeholder="Carne molida"
                      />
                    </label>
                    <label class="campo">
                      <span>Precio de venta</span>
                      <input
                        type="number"
                        min="0"
                        [ngModel]="r.precio"
                        (ngModelChange)="editarResultado($index, { precio: numero($event) })"
                        [name]="'resPrecio' + $index"
                      />
                    </label>
                  } @else {
                    <label class="campo campo--ancho">
                      <span>Producto</span>
                      <select
                        [ngModel]="r.productoId"
                        (ngModelChange)="elegirResultado($index, $event)"
                        [name]="'resProd' + $index"
                      >
                        <option value="">Seleccione</option>
                        @for (p of terminados(); track p.productoId) {
                          <option [value]="p.productoId">{{ p.nombre }} ({{ p.cantidad | number: '1.0-1' }} kg)</option>
                        }
                      </select>
                    </label>
                  }
                  <label class="campo">
                    <span>Peso que sale</span>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      [max]="pesoMaximo($index)"
                      [ngModel]="r.peso"
                      (ngModelChange)="cambiarPesoSalida($index, $event)"
                      [name]="'resPeso' + $index"
                    />
                  </label>
                  <div class="campo campo--boton">
                    <button type="button" class="link" (click)="quitarResultado($index)">Quitar</button>
                  </div>
                </div>
                <div class="resultado__pie">
                  <p class="parte">{{ porcentaje(r.peso) }}% de lo que entra</p>
                  @if (r.nuevo) {
                    @if (terminados().length > 0) {
                      <button type="button" class="btn" (click)="usarExistente($index)">Usar uno que ya existe</button>
                    }
                  } @else {
                    <p class="precio-actual">Precio actual: {{ precioDe(r.productoId) | number: '1.0-0' }}</p>
                    <button type="button" class="btn" (click)="crearNuevo($index)">Crear nuevo</button>
                  }
                </div>
              </div>
            }
          </div>
        </div>
        </div>

        <div class="modal__pie">
        <div class="balance" [class.balance--malo]="sale() > entra()">
          <div>
            <span>Entra</span>
            <strong>{{ entra() | number: '1.0-1' }} kg</strong>
          </div>
          <div>
            <span>Sale</span>
            <strong>{{ sale() | number: '1.0-1' }} kg</strong>
            <em>{{ porcentaje(sale()) }}%</em>
          </div>
          <div>
            <span>Diferencia</span>
            <strong>{{ diferencia() | number: '1.0-1' }} kg</strong>
            <em>{{ porcentaje(diferencia()) }}% merma</em>
          </div>
        </div>

        @if (error()) {
          <p class="aviso-error" role="alert">{{ error() }}</p>
        }

        <div class="acciones">
          <button type="button" class="btn" (click)="cerrado.emit()" [disabled]="guardando()">Cancelar</button>
          <button class="btn primario" type="submit" [disabled]="guardando()">
            {{ guardando() ? 'Guardando…' : edicion() ? 'Guardar cambios' : 'Registrar preparación' }}
          </button>
        </div>
        </div>
      </form>
    </div>
  `,
  styles: [
    `
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        display: grid;
        place-items: center;
        padding: 0.6rem;
        z-index: 40;
      }
      .modal {
        width: min(640px, 100%);
        max-height: calc(100vh - 1.2rem);
        overflow: hidden;
        background: var(--paper);
        border-radius: 16px;
        padding: 0.7rem 0.85rem 0.75rem;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        border: 1px solid var(--line);
        box-shadow: 0 28px 56px rgba(26, 12, 9, 0.28);
      }
      .modal__cuerpo {
        min-height: 0;
        overflow: auto;
        display: grid;
        gap: 0.55rem;
      }
      .modal__pie {
        flex-shrink: 0;
        display: grid;
        gap: 0.45rem;
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .modal__cabecera h2,
      .bloque h3 {
        margin: 0;
        font-size: 1.15rem;
      }
      .bloque h3 {
        font-size: 0.95rem;
        margin: 0;
      }
      .bloque__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.55rem;
        margin-bottom: 0.4rem;
      }
      .bloque__cabecera .btn {
        min-height: 2.4rem;
        padding: 0.4rem 0.85rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .resultados {
        display: grid;
        gap: 0.4rem;
      }
      .resultado {
        padding: 0.45rem 0.55rem;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: rgba(247, 241, 232, 0.45);
      }
      .balance {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.4rem;
      }
      .balance div {
        display: grid;
        gap: 0.05rem;
        padding: 0.4rem 0.55rem;
        border-radius: 10px;
        background: rgba(247, 241, 232, 0.7);
        border: 1px solid var(--line);
      }
      .balance span {
        color: var(--muted);
        font-size: 0.78rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        font-weight: 600;
      }
      .balance strong {
        font-size: 1rem;
      }
      .balance em,
      .parte {
        font-style: normal;
        color: var(--muted);
        font-size: 0.82rem;
        font-weight: 650;
      }
      .parte {
        margin: 0;
      }
      .balance--malo strong {
        color: #8b1e18;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.55rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
      }
      .bloque {
        display: block;
      }
      .campos {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.4rem 0.5rem;
      }
      .campo {
        display: grid;
        gap: 0.15rem;
        font-size: 0.82rem;
      }
      .campo--ancho {
        grid-column: 1 / -1;
      }
      .campo--boton {
        align-self: end;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo input,
      .campo select {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 8px;
        padding: 0.35rem 0.55rem;
        background: #fff;
        min-height: 2.15rem;
      }
      .check {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        margin: 0 0 0.8rem;
        font-size: 0.92rem;
      }
      .elegidos {
        list-style: none;
        margin: 0.4rem 0 0;
        padding: 0;
        display: grid;
        gap: 0.35rem;
      }
      .elegidos li {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.4rem 0.6rem;
        border: 1px solid rgba(139, 30, 24, 0.35);
        border-radius: 10px;
        background: rgba(139, 30, 24, 0.08);
      }
      .elegido__estado {
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #8b1e18;
      }
      .elegidos strong {
        font-weight: 700;
      }
      .elegido__peso {
        margin-left: auto;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .vacio,
      .resumen {
        margin: 0.75rem 0 0;
        color: var(--muted);
      }
      .ok {
        margin: 0.45rem 0 0;
        color: #2f5d3a;
        font-weight: 600;
      }
      .resultado__pie {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        margin-top: 0.35rem;
      }
      .resultado__pie .btn {
        min-height: 2.4rem;
        padding: 0.4rem 0.85rem;
        border-radius: 10px;
        font-weight: 600;
        margin-left: auto;
      }
      .precio-actual {
        margin: 0;
        color: var(--muted);
        font-size: 0.88rem;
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
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.55rem;
      }
      .acciones .btn {
        min-height: 2.2rem;
        padding: 0.4rem 0.9rem;
        border-radius: 10px;
        font-weight: 600;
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
export class FormularioPreparacionComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly productos = input<ExistenciaPreparacion[]>([]);
  readonly edicion = input<PreparacionDetalle | null>(null);
  readonly cerrado = output<void>();
  readonly guardado = output<void>();

  insumos = signal<InsumoBorrador[]>([]);
  resultados = signal<ResultadoBorrador[]>([]);
  insumoProducto = '';
  insumoPeso = 0;
  error = signal('');
  guardando = signal(false);

  constructor() {
    effect(() => {
      const entra = this.entra();
      const actual = this.resultados();
      const recortados = this.recortarLista(actual, entra);
      if (recortados !== actual) this.resultados.set(recortados);
    });
  }

  private originales = computed(() => {
    const mapa = new Map<string, number>();
    for (const insumo of this.edicion()?.insumos ?? []) {
      mapa.set(insumo.productoId, (mapa.get(insumo.productoId) ?? 0) + Number(insumo.peso));
    }
    return mapa;
  });

  paraPreparar = computed(() =>
    this.productos().filter((p) => {
      if (p.uso !== 'preparacion') return false;
      return this.kilosNumero(p.cantidad) + (this.originales().get(p.productoId) ?? 0) > 0;
    }),
  );

  terminados = computed(() => this.productos().filter((p) => p.uso !== 'preparacion'));

  entra = computed(() => this.insumos().reduce((total, i) => total + Number(i.peso), 0));

  sale = computed(() => this.resultados().reduce((total, r) => total + Number(r.peso), 0));

  diferencia = computed(() => this.entra() - this.sale());

  ngOnInit() {
    const actual = this.edicion();
    if (!actual) {
      this.agregarProducto();
      return;
    }
    this.insumos.set(actual.insumos.map((i) => ({ productoId: i.productoId, peso: Number(i.peso) })));
    this.resultados.set(
      actual.resultados.map((r) => ({
        nuevo: false,
        productoId: r.productoId,
        nombre: r.nombre,
        precio: Number(r.precio ?? 0),
        peso: Number(r.peso),
        actualizarPrecio: false,
      })),
    );
  }

  nombre(id: string) {
    const enLista = this.productos().find((p) => p.productoId === id)?.nombre;
    if (enLista) return enLista;
    const linea = [...(this.edicion()?.insumos ?? []), ...(this.edicion()?.resultados ?? [])].find(
      (l) => l.productoId === id,
    );
    return linea?.nombre ?? id;
  }

  precioDe(id: string) {
    return Number(this.productos().find((p) => p.productoId === id)?.precioVenta ?? 0);
  }

  porcentaje(peso: number): string {
    const base = this.entra();
    if (base <= 0) return '0';
    const pct = (Number(peso) / base) * 100;
    if (!Number.isFinite(pct)) return '0';
    const redondo = Math.round(pct * 10) / 10;
    return Number.isInteger(redondo) ? String(redondo) : redondo.toFixed(1);
  }

  private kilosNumero(cantidad: string | number) {
    const n = Number(cantidad);
    return Number.isFinite(n) ? n : 0;
  }

  elegirInsumo(id: string) {
    this.insumoProducto = id;
    this.insumoPeso = this.pesoDisponible(id);
  }

  pesoDisponible(id: string): number {
    if (!id) return 0;
    const producto = this.productos().find((p) => p.productoId === id);
    const stock = Number(producto?.cantidad ?? 0) + (this.originales().get(id) ?? 0);
    const usado = this.insumos()
      .filter((i) => i.productoId === id)
      .reduce((total, i) => total + Number(i.peso), 0);
    const queda = stock - usado;
    return Number.isFinite(queda) && queda > 0 ? queda : 0;
  }

  cambiarInsumoPeso(valor: string | number) {
    const max = this.insumoProducto ? this.pesoDisponible(this.insumoProducto) : Number.POSITIVE_INFINITY;
    this.insumoPeso = this.acotar(this.numero(valor), max);
  }

  addInsumo() {
    if (!this.insumoProducto || this.insumoPeso <= 0) return;
    const peso = this.acotar(this.insumoPeso, this.pesoDisponible(this.insumoProducto));
    if (peso <= 0) return;
    this.insumos.update((xs) => [...xs, { productoId: this.insumoProducto, peso }]);
    this.insumoProducto = '';
    this.insumoPeso = 0;
  }

  quitarInsumo(indice: number) {
    this.insumos.update((xs) => xs.filter((_, i) => i !== indice));
  }

  agregarProducto() {
    const pendiente = this.diferencia();
    const productoId = this.terminados()[0]?.productoId ?? '';
    this.resultados.update((xs) => [
      ...xs,
      {
        nuevo: productoId === '',
        productoId,
        nombre: '',
        precio: this.precioDe(productoId),
        peso: pendiente > 0 ? pendiente : 0,
        actualizarPrecio: false,
      },
    ]);
  }

  elegirResultado(indice: number, productoId: string) {
    this.editarResultado(indice, {
      productoId,
      nuevo: false,
      precio: this.precioDe(productoId),
    });
  }

  crearNuevo(indice: number) {
    this.editarResultado(indice, { nuevo: true, productoId: '', nombre: '', precio: 0 });
  }

  usarExistente(indice: number) {
    const productoId = this.terminados()[0]?.productoId ?? '';
    this.editarResultado(indice, {
      nuevo: false,
      productoId,
      nombre: '',
      precio: this.precioDe(productoId),
    });
  }

  editarResultado(indice: number, cambio: Partial<ResultadoBorrador>) {
    this.resultados.update((xs) => xs.map((r, i) => (i === indice ? { ...r, ...cambio } : r)));
  }

  quitarResultado(indice: number) {
    this.resultados.update((xs) => xs.filter((_, i) => i !== indice));
  }

  pesoMaximo(indice: number): number {
    const otros = this.resultados().reduce(
      (total, r, i) => (i === indice ? total : total + Number(r.peso || 0)),
      0,
    );
    return Math.max(0, this.redondear(this.entra() - otros));
  }

  cambiarPesoSalida(indice: number, valor: string | number) {
    this.editarResultado(indice, { peso: this.acotar(this.numero(valor), this.pesoMaximo(indice)) });
  }

  numero(valor: string | number): number {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  }

  private acotar(peso: number, max: number): number {
    const tope = Number.isFinite(max) ? max : 0;
    return this.redondear(Math.min(Math.max(0, peso), Math.max(0, tope)));
  }

  private redondear(peso: number): number {
    return Math.round(peso * 1000) / 1000;
  }

  private recortarLista(lista: ResultadoBorrador[], entra: number): ResultadoBorrador[] {
    let usado = 0;
    let cambio = false;
    const siguientes = lista.map((r) => {
      const actual = Math.max(0, Number(r.peso) || 0);
      const cabe = Math.max(0, this.redondear(entra - usado));
      const peso = Math.min(this.redondear(actual), cabe);
      usado = this.redondear(usado + peso);
      if (peso !== actual) cambio = true;
      return peso === r.peso ? r : { ...r, peso };
    });
    return cambio ? siguientes : lista;
  }

  guardar() {
    this.error.set('');
    if (this.insumos().length === 0 || this.resultados().length === 0) {
      this.error.set('Agregue insumos y al menos un producto.');
      return;
    }
    if (this.sale() > this.entra()) {
      this.error.set('El peso que sale no puede superar el que entra.');
      return;
    }
    for (const r of this.resultados()) {
      if (r.nuevo && !r.nombre.trim()) {
        this.error.set('Escriba el nombre del producto nuevo.');
        return;
      }
      if (!r.nuevo && !r.productoId) {
        this.error.set('Seleccione un producto.');
        return;
      }
      if (r.peso <= 0) {
        this.error.set('Cada producto necesita un peso que sale.');
        return;
      }
    }
    this.guardando.set(true);
    const body = {
      insumos: this.insumos().map((i) => ({ productoId: i.productoId, peso: String(i.peso) })),
      resultados: this.resultados().map((r) =>
        r.nuevo
          ? { nombre: r.nombre.trim(), precio: String(r.precio), peso: String(r.peso) }
          : { productoId: r.productoId, peso: String(r.peso) },
      ),
    };
    const id = this.edicion()?.id;
    const peticion = id ? this.api.put(`/api/preparaciones/${id}`, body) : this.api.post('/api/preparaciones', body);
    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.guardado.emit();
      },
      error: (e) => {
        this.guardando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo guardar');
      },
    });
  }
}
