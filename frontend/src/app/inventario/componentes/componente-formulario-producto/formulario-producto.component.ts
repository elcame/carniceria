import { Component, OnInit, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { AuthService } from '../../../nucleo/auth.service';
import { PermisosService } from '../../../nucleo/permisos.service';
import { FormularioProveedorComponent } from '../../../proveedores/componentes/componente-formulario/formulario-proveedor.component';
import { Proveedor } from '../../../proveedores/models/proveedor';
import { TutorialService } from '../../../tutorial/tutorial.service';

@Component({
  selector: 'app-formulario-producto',
  standalone: true,
  imports: [FormsModule, FormularioProveedorComponent],
  template: `
    <div class="modal-fondo" (click)="onFondoClick($event)" role="presentation">
      <form
        class="modal modal--producto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-producto"
        data-tour="form-producto"
        (ngSubmit)="guardar()"
        (click)="$event.stopPropagation()"
      >
        <header class="modal__cabecera">
          <h2 id="titulo-producto">Nuevo producto</h2>
          <button type="button" class="cerrar" (click)="cerrar.emit()" aria-label="Cerrar">×</button>
        </header>

        <div class="cuerpo">
          <div class="bloque">
            <p class="bloque__titulo">Ficha</p>
            <label class="campo campo--ancho">
              <span>Nombre</span>
              <input [(ngModel)]="nombre" name="nombre" required data-tour="prod-nombre" />
            </label>
            <div class="fila">
              <label class="campo">
                <span>Categoría</span>
                <select [(ngModel)]="categoria" name="categoria">
                  <option value="res">Res</option>
                  <option value="cerdo">Cerdo</option>
                  <option value="pollo">Pollo</option>
                  <option value="embutido">Embutido</option>
                  <option value="preparado">Preparado</option>
                  <option value="otro">Otro</option>
                </select>
              </label>
              <label class="campo">
                <span>Unidad</span>
                <select [(ngModel)]="unidad" name="unidad">
                  <option value="kg">kg</option>
                  <option value="unidad">unidad</option>
                </select>
              </label>
            </div>
            <label class="campo">
              <span>Precio de venta</span>
              <input type="number" step="1" min="0" [(ngModel)]="precioVenta" name="precioVenta" />
            </label>
            <div class="usos" role="radiogroup" aria-label="Uso del producto">
              <label class="uso">
                <input type="radio" name="uso" value="terminado" [(ngModel)]="uso" />
                Producto terminado
              </label>
              <label class="uso">
                <input type="radio" name="uso" value="preparacion" [(ngModel)]="uso" />
                Puede tener preparación
              </label>
            </div>
          </div>

          <div class="bloque">
            <p class="bloque__titulo">Primer ingreso</p>
            <div class="fila">
              <label class="campo">
                <span>Cantidad</span>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  [(ngModel)]="cantidad"
                  name="cantidad"
                  required
                  data-tour="ingreso-cantidad"
                />
              </label>
              <label class="campo">
                <span>Costo unitario</span>
                <input
                  type="number"
                  step="1"
                  min="0"
                  [(ngModel)]="costoUnitario"
                  name="costoUnitario"
                  required
                  data-tour="ingreso-costo"
                />
              </label>
            </div>
            <div class="prov-fila">
              <label class="campo campo--crece">
                <span>Proveedor</span>
                <select [(ngModel)]="proveedorId" name="proveedorId" data-tour="ingreso-proveedor">
                  <option value="">Sin proveedor</option>
                  @for (p of proveedores(); track p.id) {
                    <option [value]="p.id">{{ p.nombre }} (#{{ p.numero }})</option>
                  }
                </select>
              </label>
              @if (permisos.modificar('proveedores')) {
                <button class="btn btn--compacto" type="button" (click)="mostrarNuevo.set(true)">
                  Nuevo
                </button>
              }
            </div>
          </div>

          @if (error()) {
            <p class="aviso-error" role="alert">{{ error() }}</p>
          }
        </div>

        <div class="acciones">
          <button class="btn" type="button" (click)="cerrar.emit()">Cancelar</button>
          <button class="btn primario" type="submit" data-tour="prod-guardar" [disabled]="guardando()">
            {{ guardando() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </form>

      @if (permisos.modificar('proveedores') && mostrarNuevo()) {
        <div
          class="modal modal--prov"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-nuevo-prov-producto"
          (click)="$event.stopPropagation()"
        >
          <header class="modal__cabecera">
            <h2 id="titulo-nuevo-prov-producto">Nuevo proveedor</h2>
            <button type="button" class="cerrar" (click)="mostrarNuevo.set(false)" aria-label="Cerrar">
              ×
            </button>
          </header>
          <div class="prov-wrap">
            <app-formulario-proveedor [plano]="true" (creado)="onProveedorCreado($event)" />
          </div>
        </div>
      }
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
        transform: translateY(-50%);
        width: min(400px, calc(100vw - 1.5rem));
        max-height: min(96vh, 640px);
        overflow: hidden;
        background: var(--paper);
        border-radius: 12px;
        padding: 0;
        display: flex;
        flex-direction: column;
        border: 1px solid var(--line);
        box-shadow: 0 22px 48px rgba(26, 12, 9, 0.26);
      }
      /* Par centrado: producto fija a la izquierda del par; proveedor a la derecha sin mover el primero */
      .modal--producto {
        left: max(0.75rem, calc(50% - 400px - 0.425rem));
        width: min(400px, calc(100vw - 1.5rem));
      }
      .modal--prov {
        left: calc(50% + 0.425rem);
        width: min(400px, calc(100vw - 1.5rem));
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.7rem 0.9rem;
        border-bottom: 1px solid var(--line);
        flex-shrink: 0;
      }
      .modal__cabecera h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 650;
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
      .cuerpo {
        padding: 0.75rem 0.9rem;
        display: grid;
        gap: 0.7rem;
        overflow: auto;
      }
      .bloque {
        display: grid;
        gap: 0.45rem;
      }
      .bloque__titulo {
        margin: 0;
        font-size: 0.72rem;
        font-weight: 650;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #5a4338;
      }
      .fila {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.45rem 0.55rem;
      }
      .campo {
        display: grid;
        gap: 0.2rem;
        font-size: 0.82rem;
        color: var(--muted);
        margin: 0;
      }
      .campo span {
        font-weight: 600;
        color: #5a4338;
      }
      .campo--ancho {
        grid-column: 1 / -1;
      }
      .usos {
        display: grid;
        gap: 0.35rem;
      }
      .uso {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        font-size: 0.88rem;
        font-weight: 600;
        color: #5a4338;
      }
      .uso input {
        accent-color: #8b1e18;
      }
      .campo input,
      .campo select {
        margin: 0;
        min-height: 2.15rem;
        padding: 0.35rem 0.5rem;
        font-size: 0.9rem;
      }
      .prov-fila {
        display: flex;
        align-items: flex-end;
        gap: 0.45rem;
      }
      .campo--crece {
        flex: 1;
        min-width: 0;
      }
      .btn--compacto {
        flex-shrink: 0;
        min-height: 2.15rem;
        padding: 0.35rem 0.7rem;
        font-size: 0.85rem;
      }
      .aviso-error {
        margin: 0;
        padding: 0.45rem 0.6rem;
        border-radius: 8px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.82rem;
        font-weight: 600;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.45rem;
        padding: 0.65rem 0.9rem;
        border-top: 1px solid var(--line);
        flex-shrink: 0;
        background: rgba(247, 241, 232, 0.55);
      }
      .acciones .btn {
        min-height: 2.25rem;
        padding: 0.4rem 0.95rem;
        font-size: 0.9rem;
        font-weight: 600;
      }
      .btn:disabled {
        opacity: 0.65;
        cursor: wait;
      }
      .prov-wrap {
        padding: 0.7rem 0.9rem 0.85rem;
        overflow: auto;
      }
      :host ::ng-deep .prov-wrap .form-prov {
        gap: 0.55rem;
      }
      :host ::ng-deep .prov-wrap .form-prov__cabecera p {
        font-size: 0.8rem;
        margin: 0;
      }
      :host ::ng-deep .prov-wrap .form-prov__campos {
        gap: 0.45rem 0.55rem;
      }
      :host ::ng-deep .prov-wrap .campo span {
        font-size: 0.78rem;
      }
      :host ::ng-deep .prov-wrap .campo input,
      :host ::ng-deep .prov-wrap .campo textarea {
        min-height: 2.05rem;
        padding: 0.3rem 0.45rem;
        font-size: 0.88rem;
      }
      :host ::ng-deep .prov-wrap textarea {
        min-height: 3.2rem;
      }
      :host ::ng-deep .prov-wrap .btn.primario {
        min-height: 2.2rem;
        padding: 0.4rem 0.85rem;
        font-size: 0.88rem;
        width: 100%;
      }
      @media (max-width: 860px) {
        .modal {
          position: relative;
          top: auto;
          left: auto !important;
          transform: none;
          width: 100%;
          max-width: 400px;
          margin: 0.75rem auto;
        }
        .modal-fondo {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          padding: 0.75rem;
        }
      }
      @media (max-width: 420px) {
        .fila {
          grid-template-columns: 1fr;
        }
        .prov-fila {
          flex-direction: column;
          align-items: stretch;
        }
      }
    `,
  ],
})
export class FormularioProductoComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly permisos = inject(PermisosService);
  private readonly tutorial = inject(TutorialService);

  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  readonly proveedores = signal<Proveedor[]>([]);
  readonly mostrarNuevo = signal(false);
  readonly error = signal('');
  readonly guardando = signal(false);

  nombre = '';
  categoria = 'res';
  unidad = 'kg';
  uso: 'terminado' | 'preparacion' = 'terminado';
  precioVenta = 0;
  cantidad = 0;
  costoUnitario = 0;
  proveedorId = '';

  ngOnInit() {
    this.cargarProveedores();
  }

  onFondoClick(event: MouseEvent) {
    if (event.target !== event.currentTarget) return;
    if (this.mostrarNuevo()) {
      this.mostrarNuevo.set(false);
      return;
    }
    this.cerrar.emit();
  }

  cargarProveedores() {
    this.api.get<Proveedor[]>('/api/proveedores?activos=1').subscribe({
      next: (lista) => this.proveedores.set(lista ?? []),
      error: () => {
        if (this.proveedores().length === 0) {
          this.error.set('No se pudo cargar la lista de proveedores.');
        }
      },
    });
  }

  onProveedorCreado(proveedor: Proveedor) {
    this.proveedores.update((lista) =>
      lista.some((p) => p.id === proveedor.id) ? lista : [proveedor, ...lista],
    );
    this.proveedorId = proveedor.id;
    this.mostrarNuevo.set(false);
    this.cargarProveedores();
  }

  guardar() {
    this.error.set('');
    const nombre = this.nombre.trim();
    const precioVenta = Number(this.precioVenta);
    const cantidad = Number(this.cantidad);
    const costoUnitario = Number(this.costoUnitario);

    if (!nombre) {
      this.error.set('El nombre es obligatorio.');
      return;
    }
    if (!Number.isFinite(precioVenta) || precioVenta < 0) {
      this.error.set('El precio de venta no puede ser negativo.');
      return;
    }
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      this.error.set('La cantidad debe ser mayor que cero.');
      return;
    }
    if (!Number.isFinite(costoUnitario) || costoUnitario < 0) {
      this.error.set('El costo unitario no puede ser negativo.');
      return;
    }

    this.guardando.set(true);
    this.api
      .post<{ id: string }>('/api/productos', {
        nombre,
        categoria: this.categoria,
        unidad: this.unidad,
        uso: this.uso,
        precioVenta: String(precioVenta),
      })
      .subscribe({
        next: (prod) => {
          this.tutorial.registrarAccion('producto-guardado');
          const sucursalId = this.auth.sesion()?.sucursalActiva;
          if (!sucursalId) {
            this.guardando.set(false);
            this.error.set('Producto creado, pero falta sucursal activa para el stock');
            this.guardado.emit();
            return;
          }
          const body: Record<string, unknown> = {
            sucursalId,
            productoId: prod.id,
            cantidad: String(cantidad),
            costoUnitario: String(costoUnitario),
          };
          if (this.proveedorId) {
            body['proveedorId'] = this.proveedorId;
          }
          this.api.post('/api/entradas', body).subscribe({
            next: () => {
              this.guardando.set(false);
              this.guardado.emit();
            },
            error: (e) => {
              this.guardando.set(false);
              this.error.set(
                this.mensaje(e, 'Producto creado; no se pudo registrar el stock. Use Ingresar en la fila.'),
              );
            },
          });
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(this.mensaje(e, 'No se pudo crear el producto'));
        },
      });
  }

  private mensaje(e: { error?: { error?: unknown } }, fallback: string): string {
    const msg = e?.error?.error;
    return typeof msg === 'string' && msg.trim() ? msg : fallback;
  }
}
