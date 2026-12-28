import {
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface OpcionBuscador {
  id: string;
  etiqueta: string;
  detalle?: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-buscador-opciones',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="buscador" [attr.data-testid]="testId()">
      <div class="buscador__campo">
        <input
          type="search"
          autocomplete="off"
          [placeholder]="placeholder()"
          [ngModel]="texto()"
          (ngModelChange)="onTexto($event)"
          (focus)="abrir()"
          [attr.aria-expanded]="abierto()"
          aria-autocomplete="list"
          role="combobox"
        />
        @if (valorId() || texto()) {
          <button type="button" class="limpiar" (click)="limpiar()" aria-label="Limpiar">
            ×
          </button>
        }
      </div>

      @if (abierto() && (visibles().length || permitirVacio())) {
        <ul class="lista" role="listbox">
          @if (permitirVacio()) {
            <li>
              <button
                type="button"
                class="opcion"
                [class.opcion--activa]="!valorId()"
                (mousedown)="seleccionar($event, '')"
              >
                {{ etiquetaVacio() }}
              </button>
            </li>
          }
          @for (o of visibles(); track o.id) {
            <li>
              <button
                type="button"
                class="opcion"
                [class.opcion--activa]="o.id === valorId()"
                [disabled]="!!o.disabled"
                (mousedown)="seleccionar($event, o.id)"
              >
                <span class="opcion__eti">{{ o.etiqueta }}</span>
                @if (o.detalle) {
                  <span class="opcion__det">{{ o.detalle }}</span>
                }
              </button>
            </li>
          }
        </ul>
      } @else if (abierto() && texto().trim() && !visibles().length) {
        <p class="vacio" role="status">Sin coincidencias</p>
      }
    </div>
  `,
  styles: [
    `
      .buscador {
        position: relative;
        display: grid;
        gap: 0.35rem;
        min-width: 0;
      }
      .buscador__campo {
        position: relative;
      }
      .buscador__campo input {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 2rem 0.65rem 0.8rem;
        background: #fff;
        min-height: 2.65rem;
        width: 100%;
        box-sizing: border-box;
      }
      .limpiar {
        position: absolute;
        right: 0.35rem;
        top: 50%;
        transform: translateY(-50%);
        border: 0;
        background: transparent;
        color: var(--muted);
        font-size: 1.15rem;
        line-height: 1;
        cursor: pointer;
        padding: 0.2rem 0.35rem;
      }
      .lista {
        list-style: none;
        margin: 0;
        padding: 0.25rem;
        position: absolute;
        z-index: 5;
        left: 0;
        right: 0;
        top: calc(100% + 0.2rem);
        max-height: 14rem;
        overflow: auto;
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.16);
        display: grid;
        gap: 0.15rem;
      }
      .opcion {
        width: 100%;
        display: grid;
        gap: 0.1rem;
        text-align: left;
        border: 0;
        background: transparent;
        border-radius: 8px;
        padding: 0.55rem 0.65rem;
        font: inherit;
        cursor: pointer;
        color: inherit;
      }
      .opcion:hover:not(:disabled),
      .opcion--activa {
        background: rgba(139, 30, 24, 0.08);
      }
      .opcion:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .opcion__eti {
        font-weight: 650;
      }
      .opcion__det {
        font-size: 0.82rem;
        color: var(--muted);
      }
      .vacio {
        margin: 0;
        padding: 0.55rem 0.65rem;
        position: absolute;
        z-index: 5;
        left: 0;
        right: 0;
        top: calc(100% + 0.2rem);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        color: var(--muted);
        font-size: 0.88rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.12);
      }
    `,
  ],
})
export class BuscadorOpcionesComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly opciones = input<OpcionBuscador[]>([]);
  readonly valorId = input('');
  readonly placeholder = input('Escriba para buscar');
  readonly permitirVacio = input(false);
  readonly etiquetaVacio = input('Sin selección');
  readonly testId = input('buscador-opciones');
  /** Si true, muestra las opciones del padre sin filtrar en local (búsqueda remota). */
  readonly remoto = input(false);

  readonly valorIdChange = output<string>();
  readonly consultaChange = output<string>();

  readonly texto = signal('');
  readonly abierto = signal(false);
  /** true = el texto refleja la selección; false = el usuario está escribiendo. */
  private readonly modoSeleccion = signal(true);

  readonly visibles = computed(() => {
    const ops = this.opciones();
    if (this.remoto()) return ops;
    if (this.modoSeleccion() && this.valorId()) return ops;
    const q = this.texto().trim().toLowerCase();
    if (!q) return ops;
    return ops.filter((o) => {
      const et = o.etiqueta.toLowerCase();
      const det = (o.detalle ?? '').toLowerCase();
      return et.includes(q) || det.includes(q);
    });
  });

  constructor() {
    effect(() => {
      const id = this.valorId();
      const ops = this.opciones();
      if (!this.modoSeleccion()) return;
      if (!id) {
        this.texto.set('');
        return;
      }
      const op = ops.find((o) => o.id === id);
      if (op) this.texto.set(this.etiquetaCompleta(op));
    });
  }

  @HostListener('document:click', ['$event'])
  onDocClick(ev: MouseEvent) {
    if (!this.host.nativeElement.contains(ev.target as Node)) {
      this.abierto.set(false);
      this.modoSeleccion.set(true);
    }
  }

  abrir() {
    this.abierto.set(true);
    if (this.valorId() && this.modoSeleccion()) {
      this.texto.set('');
      this.modoSeleccion.set(false);
      this.consultaChange.emit('');
    }
  }

  onTexto(v: string) {
    this.modoSeleccion.set(false);
    this.texto.set(v);
    this.abierto.set(true);
    this.consultaChange.emit(v);
    if (this.valorId()) this.valorIdChange.emit('');
  }

  seleccionar(ev: MouseEvent, id: string) {
    ev.preventDefault();
    const op = this.opciones().find((o) => o.id === id);
    if (op?.disabled) return;
    this.modoSeleccion.set(true);
    this.valorIdChange.emit(id);
    if (!id) this.texto.set('');
    else if (op) this.texto.set(this.etiquetaCompleta(op));
    this.abierto.set(false);
  }

  limpiar() {
    this.texto.set('');
    this.modoSeleccion.set(false);
    this.valorIdChange.emit('');
    this.consultaChange.emit('');
    this.abierto.set(true);
  }

  private etiquetaCompleta(o: OpcionBuscador): string {
    return o.detalle ? `${o.etiqueta} — ${o.detalle}` : o.etiqueta;
  }
}
