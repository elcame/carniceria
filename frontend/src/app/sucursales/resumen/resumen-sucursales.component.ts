import { Component, input } from '@angular/core';

@Component({
  selector: 'app-resumen-sucursales',
  standalone: true,
  template: `
    <div class="resumen" data-tour="resumen-sucursales">
      <article>
        <span>Locales</span>
        <strong>{{ total() }}</strong>
      </article>
      <article>
        <span>Activas</span>
        <strong>{{ activas() }}</strong>
      </article>
      <article>
        <span>Nómina asignada</span>
        <strong>{{ personal() }}</strong>
      </article>
    </div>
  `,
  styles: [
    `
      .resumen {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.85rem;
        margin-bottom: 1.1rem;
      }
      article {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 0.95rem 1.05rem;
        display: grid;
        gap: 0.25rem;
        box-shadow: 0 8px 22px rgba(26, 12, 9, 0.035);
      }
      span {
        font-size: 0.82rem;
        color: var(--muted);
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      strong {
        font-family: 'Fraunces', serif;
        font-size: 1.65rem;
        font-weight: 500;
        line-height: 1.1;
      }
      @media (max-width: 640px) {
        .resumen {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ResumenSucursalesComponent {
  readonly total = input(0);
  readonly activas = input(0);
  readonly personal = input(0);
}
