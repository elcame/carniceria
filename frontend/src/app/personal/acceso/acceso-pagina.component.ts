import { Component } from '@angular/core';
import { AccesoRolesComponent } from './acceso-roles.component';

@Component({
  selector: 'app-acceso-pagina',
  standalone: true,
  imports: [AccesoRolesComponent],
  template: `
    <section class="page acceso-pagina">
      <header>
        <h1>Acceso por rol</h1>
        <p>Defina qué pantallas abre cada rol y cuáles puede cambiar.</p>
      </header>
      <app-acceso-roles />
    </section>
  `,
  styles: [
    `
      .acceso-pagina {
        max-width: 1100px;
      }
      header {
        margin-bottom: 1.1rem;
      }
      h1 {
        margin: 0;
        font-size: clamp(1.75rem, 2.2vw, 2.1rem);
      }
      header p {
        margin: 0.45rem 0 0;
        color: var(--muted);
        max-width: 40rem;
        line-height: 1.45;
      }
    `,
  ],
})
export class AccesoPaginaComponent {}
