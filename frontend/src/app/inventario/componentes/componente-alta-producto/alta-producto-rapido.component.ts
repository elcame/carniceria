import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../nucleo/api.service';
import { Producto, UsoProducto } from '../../models/producto';

@Component({
  selector: 'app-alta-producto-rapido',
  standalone: true,
  imports: [FormsModule],
  template: `
    <form class="alta" (ngSubmit)="guardar()">
      <label>
        Nombre
        <input name="nombre" [(ngModel)]="nombre" required />
      </label>
      <div class="fila">
        <label>
          Categoría
          <select name="categoria" [(ngModel)]="categoria">
            <option value="res">Res</option>
            <option value="cerdo">Cerdo</option>
            <option value="pollo">Pollo</option>
            <option value="embutido">Embutido</option>
            <option value="preparado">Preparado</option>
            <option value="otro">Otro</option>
          </select>
        </label>
        <label>
          Unidad
          <select name="unidad" [(ngModel)]="unidad">
            <option value="kg">kg</option>
            <option value="unidad">unidad</option>
          </select>
        </label>
      </div>
      <label>
        Precio de venta
        <input type="number" min="0" step="1" name="precio" [(ngModel)]="precioVenta" />
      </label>
      <div class="usos">
        <label class="uso">
          <input type="radio" name="uso" value="terminado" [(ngModel)]="uso" />
          Terminado
        </label>
        <label class="uso">
          <input type="radio" name="uso" value="preparacion" [(ngModel)]="uso" />
          Preparación
        </label>
      </div>
      @if (error()) {
        <p class="aviso" role="alert">{{ error() }}</p>
      }
      <div class="acciones">
        <button type="button" class="btn" (click)="cancelado.emit()" [disabled]="guardando()">Cancelar</button>
        <button type="submit" class="btn primario" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Crear producto' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .alta {
        display: grid;
        gap: 0.65rem;
      }
      label {
        display: grid;
        gap: 0.25rem;
        font-size: 0.86rem;
        font-weight: 600;
        color: #5a4338;
      }
      .fila {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
      }
      input:not([type='radio']),
      select {
        width: 100%;
        margin: 0;
        min-height: 2.4rem;
        padding: 0.4rem 0.65rem;
        font: inherit;
        color: var(--ink);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
      }
      select {
        appearance: none;
        background-image: linear-gradient(45deg, transparent 50%, #8b1e18 50%),
          linear-gradient(135deg, #8b1e18 50%, transparent 50%);
        background-position:
          calc(100% - 16px) 50%,
          calc(100% - 11px) 50%;
        background-size:
          5px 5px,
          5px 5px;
        background-repeat: no-repeat;
        padding-right: 1.8rem;
      }
      input:focus,
      select:focus {
        outline: none;
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.2);
      }
      .usos {
        display: flex;
        gap: 0.85rem;
        flex-wrap: wrap;
      }
      .uso {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        font-weight: 500;
      }
      .uso input {
        width: 1rem;
        height: 1rem;
        margin: 0;
        accent-color: #8b1e18;
      }
      .aviso {
        margin: 0;
        color: #8b1e18;
        font-weight: 600;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.45rem;
      }
    `,
  ],
})
export class AltaProductoRapidoComponent {
  private readonly api = inject(ApiService);
  readonly creado = output<Producto>();
  readonly cancelado = output<void>();

  nombre = '';
  categoria = 'res';
  unidad = 'kg';
  precioVenta: number | null = 0;
  uso: UsoProducto = 'terminado';
  error = signal('');
  guardando = signal(false);

  guardar() {
    this.error.set('');
    const nombre = this.nombre.trim();
    const precio = Number(this.precioVenta);
    if (!nombre) {
      this.error.set('El nombre es obligatorio');
      return;
    }
    if (!Number.isFinite(precio) || precio < 0) {
      this.error.set('El precio de venta no puede ser negativo');
      return;
    }
    this.guardando.set(true);
    this.api
      .post<Producto>('/api/productos', {
        nombre,
        categoria: this.categoria,
        unidad: this.unidad,
        uso: this.uso,
        precioVenta: String(precio),
      })
      .subscribe({
        next: (producto) => {
          this.guardando.set(false);
          this.creado.emit(producto);
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(e.error?.error ?? 'No se pudo crear el producto');
        },
      });
  }
}
