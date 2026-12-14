import { Component } from '@angular/core';
import { RolInfo } from '../models/persona';

@Component({
  selector: 'app-roles-negocio',
  standalone: true,
  template: `
    <section class="roles" data-tour="roles-negocio">
      <header class="roles__cabecera">
        <h2>Roles del negocio</h2>
        <p>Qué puede hacer cada tipo de usuario en DíaNeto.</p>
      </header>
      <div class="roles__grid">
        @for (r of roles; track r.id) {
          <article class="rol-card" [attr.data-rol]="r.id">
            <h3>{{ r.titulo }}</h3>
            <p class="rol-card__resumen">{{ r.resumen }}</p>
            <ul>
              @for (item of r.puede; track item) {
                <li>{{ item }}</li>
              }
            </ul>
          </article>
        }
      </div>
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
      .roles__cabecera h2 {
        margin: 0;
        font-size: 1.2rem;
      }
      .roles__cabecera p {
        margin: 0.35rem 0 0;
        color: var(--muted);
        font-size: 0.95rem;
      }
      .roles__grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        margin-top: 1rem;
      }
      .rol-card {
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 1rem 1.05rem;
        background: rgba(247, 241, 232, 0.45);
      }
      .rol-card[data-rol='dueno'] {
        border-color: rgba(139, 30, 24, 0.28);
        background: linear-gradient(165deg, rgba(196, 92, 82, 0.1), rgba(247, 241, 232, 0.5));
      }
      .rol-card h3 {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.15rem;
        font-weight: 500;
      }
      .rol-card__resumen {
        margin: 0.4rem 0 0.7rem;
        color: var(--muted);
        font-size: 0.92rem;
        line-height: 1.4;
      }
      .rol-card ul {
        margin: 0;
        padding-left: 1.1rem;
        display: grid;
        gap: 0.35rem;
        font-size: 0.92rem;
        line-height: 1.35;
      }
      @media (max-width: 720px) {
        .roles__grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class RolesNegocioComponent {
  readonly roles: RolInfo[] = [
    {
      id: 'dueno',
      titulo: 'Propietario',
      resumen: 'Control total del negocio: costos, sucursales y nómina.',
      puede: [
        'Crear y editar sucursales',
        'Ver costos y resultado del día',
        'Registrar ingresos y proveedores',
        'Crear cajeros y asignar locales',
      ],
    },
    {
      id: 'cajero',
      titulo: 'Cajero',
      resumen: 'Opera el mostrador en las sucursales que le asigne el propietario.',
      puede: [
        'Vender en su sucursal activa',
        'Ver inventario necesario para vender',
        'Registrar clientes y gastos del local',
        'Imprimir recibos del turno',
      ],
    },
  ];
}
