import { Component, input, output } from '@angular/core';
import { RolPersonal } from '../models/persona';

@Component({
  selector: 'app-listado-roles',
  standalone: true,
  template: `
    <section class="roles" data-tour="roles-negocio">
      <header class="roles__cabecera">
        <div>
          <h2>Roles del negocio</h2>
          <p>Cree los roles que use: preparador, domiciliario u otros que invente.</p>
        </div>
        <button type="button" class="btn primario" (click)="nuevo.emit()">Nuevo rol</button>
      </header>

      @if (roles().length === 0) {
        <div class="vacio">
          <p>Aún no hay roles. Cree el primero para poder registrar la nómina.</p>
        </div>
      } @else {
        <div class="grid">
          @for (r of roles(); track r.id) {
            <article class="card">
              <h3>{{ r.nombre }}</h3>
              <p>{{ r.descripcion || 'Sin descripción' }}</p>
              <div class="acciones">
                <button type="button" class="link" (click)="editar.emit(r)">Editar</button>
                <button type="button" class="link link--suave" (click)="eliminar.emit(r)">Eliminar</button>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      .roles {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1.15rem 1.25rem 1.3rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
      }
      .roles__cabecera {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1rem;
      }
      .roles__cabecera h2 {
        margin: 0;
        font-size: 1.2rem;
      }
      .roles__cabecera p {
        margin: 0.35rem 0 0;
        color: var(--muted);
        font-size: 0.95rem;
      }
      .vacio {
        padding: 1.5rem;
        text-align: center;
        color: var(--muted);
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 0.85rem;
      }
      .card {
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 0.95rem 1rem;
        background: rgba(247, 241, 232, 0.45);
        display: grid;
        gap: 0.4rem;
      }
      .card h3 {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.1rem;
        font-weight: 500;
      }
      .card p {
        margin: 0;
        color: var(--muted);
        font-size: 0.9rem;
        line-height: 1.4;
        min-height: 2.5rem;
      }
      .acciones {
        display: flex;
        gap: 0.75rem;
        margin-top: 0.25rem;
      }
      .link--suave {
        color: var(--muted);
      }
    `,
  ],
})
export class ListadoRolesComponent {
  readonly roles = input<RolPersonal[]>([]);
  readonly nuevo = output<void>();
  readonly editar = output<RolPersonal>();
  readonly eliminar = output<RolPersonal>();
}
