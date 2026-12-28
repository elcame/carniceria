import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Sucursal } from '../models/sucursal';

export interface PersonaResumen {
  id: string;
  nombre: string;
  rolNombre?: string;
  activo: boolean;
  sucursalId?: string | null;
}

@Component({
  selector: 'app-personal-por-sucursal',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="bloque" data-tour="personal-por-sucursal">
      <header class="bloque__cabecera">
        <div class="bloque__titulo">
          <h2>Nómina por sucursal</h2>
          <a class="btn" routerLink="/panel/nomina">Ir a Nómina</a>
        </div>
        <p>Quién trabaja en cada local. Gestione roles y pagos en Nómina.</p>
      </header>

      <div class="grid">
        @for (s of sucursales(); track s.id) {
          <article class="card">
            <h3>{{ s.nombre }}</h3>
            <p class="meta">{{ s.direccion || 'Sin dirección' }} · {{ s.activa ? 'Activa' : 'Inactiva' }}</p>
            @if (personasDe(s.id).length === 0) {
              <p class="vacio">Sin personas asignadas todavía.</p>
            } @else {
              <ul>
                @for (p of personasDe(s.id); track p.id) {
                  <li>
                    <span>{{ p.nombre }}@if (p.rolNombre) { · {{ p.rolNombre }}}</span>
                    <em [class.off]="!p.activo">{{ p.activo ? 'Activo' : 'Inactivo' }}</em>
                  </li>
                }
              </ul>
            }
          </article>
        }
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
        height: 100%;
      }
      .bloque {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1.15rem 1.25rem 1.3rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
        height: 100%;
        box-sizing: border-box;
      }
      .bloque__cabecera {
        margin-bottom: 1rem;
      }
      .bloque__titulo {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .bloque__cabecera h2 {
        margin: 0;
        font-size: 1.2rem;
      }
      .bloque__cabecera p {
        margin: 0.4rem 0 0;
        color: var(--muted);
        font-size: 0.95rem;
      }
      .bloque__cabecera .btn {
        text-decoration: none;
        flex-shrink: 0;
        min-height: 2.4rem;
        border-radius: 10px;
        padding: 0.5rem 0.95rem;
      }
      .grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 0.85rem;
      }
      .card {
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 0.9rem 1rem;
        background: rgba(247, 241, 232, 0.4);
      }
      .card h3 {
        margin: 0;
        font-size: 1.05rem;
      }
      .meta {
        margin: 0.3rem 0 0.7rem;
        color: var(--muted);
        font-size: 0.88rem;
      }
      .vacio {
        margin: 0;
        color: var(--muted);
        font-size: 0.92rem;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.4rem;
      }
      li {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        font-size: 0.92rem;
        padding: 0.35rem 0;
        border-top: 1px solid rgba(217, 203, 189, 0.65);
      }
      li:first-child {
        border-top: 0;
        padding-top: 0;
      }
      em {
        font-style: normal;
        font-size: 0.8rem;
        font-weight: 600;
        color: #2f5d3a;
      }
      em.off {
        color: #6b5648;
      }
    `,
  ],
})
export class PersonalPorSucursalComponent {
  readonly sucursales = input<Sucursal[]>([]);
  readonly personas = input<PersonaResumen[]>([]);

  personasDe(sucursalId: string): PersonaResumen[] {
    return this.personas().filter((p) => p.sucursalId === sucursalId);
  }
}
