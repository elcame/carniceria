import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoMonogramaComponent } from '../../marca/logo-monograma.component';

@Component({
  selector: 'app-hero-landing',
  standalone: true,
  imports: [RouterLink, LogoMonogramaComponent],
  template: `
    <section id="inicio" class="hero" aria-labelledby="titulo-hero">
      <div
        class="media"
        role="img"
        aria-label="Carnicería de barrio al amanecer: azulejos, carne colgada y luz de madrugada."
      ></div>
      <div class="shade" aria-hidden="true"></div>
      <div class="panel">
        <div class="copy">
          <div class="brand">
            <app-logo-monograma [size]="48" color="#1A0C09" accent="#8B1E18" />
            <p class="nombre">DíaNeto</p>
          </div>
          <p class="oferta"><span>Prueba gratis</span> Sin tarjeta · carnicerías en Colombia</p>
          <h1 id="titulo-hero">Software para carnicerías en Colombia: del amanecer al neto del día</h1>
          <p class="lead">
            Inventario por sucursal, preparación con merma y el neto del día en pesos. El costo lo ve solo el dueño; el
            cajero vende sin perder el ritmo del mostrador.
          </p>
          <div class="cta">
            <a routerLink="/registro" class="btn">Empezar prueba gratis</a>
            <a routerLink="/ingresar" class="btn-sec">Ya tengo cuenta</a>
          </div>
          <p class="nota">Sin factura electrónica DIAN. Recibo imprimible en la térmica del local.</p>
        </div>

        <aside class="tarjeta" aria-label="Rutina del día">
          <header class="tarjeta-cab">
            <div>
              <p class="kicker">Panel de jornada</p>
              <h2 id="rutina-titulo">La rutina que ordena el local</h2>
            </div>
            <span class="estado">Activo · hoy</span>
          </header>

          <div class="tarjeta-meta" aria-hidden="true">
            <span>Sucursal</span>
            <strong>Todas</strong>
            <span>Turno</span>
            <strong>Completo</strong>
          </div>

          <div class="lista" role="listbox" aria-labelledby="rutina-titulo">
            @for (item of rutina; track item.id; let i = $index) {
              <button
                type="button"
                class="fila"
                role="option"
                [attr.aria-selected]="activo() === i"
                [class.on]="activo() === i"
                (click)="activo.set(i)"
              >
                <span class="hora">{{ item.hora }}</span>
                <span class="cuerpo">
                  <strong>{{ item.titulo }}</strong>
                  <span>{{ item.texto }}</span>
                </span>
                <span class="marca" aria-hidden="true">{{ activo() === i ? '●' : '○' }}</span>
              </button>
            }
          </div>
        </aside>
      </div>
    </section>
  `,
  styles: [
    `
      .hero {
        position: relative;
        isolation: isolate;
        min-height: min(88svh, 860px);
        display: grid;
        align-items: end;
        overflow: hidden;
        color: #1a0c09;
        scroll-margin-top: 5.5rem;
        background: #f7f1e8;
      }

      .media {
        position: absolute;
        inset: 0;
        z-index: 0;
        background: url('/hero-madrugada.jpg') center / cover no-repeat;
      }

      .shade {
        position: absolute;
        inset: 0;
        z-index: 1;
        background:
          linear-gradient(115deg, rgba(247, 241, 232, 0.97) 0%, rgba(247, 241, 232, 0.9) 34%, rgba(18, 28, 48, 0.42) 100%),
          linear-gradient(0deg, rgba(247, 241, 232, 0.72) 0%, transparent 48%);
      }

      .panel {
        position: relative;
        z-index: 2;
        width: min(1180px, 100%);
        margin: 0 auto;
        display: grid;
        grid-template-columns: 1.1fr 0.95fr;
        gap: clamp(1.25rem, 4vw, 2.5rem);
        padding: clamp(2.4rem, 7vh, 4.2rem) clamp(1rem, 3vw, 2rem);
        animation: up 0.85s ease both;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        margin-bottom: 0.7rem;
      }

      .oferta {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin: 0 0 0.75rem;
        color: #5c4a3e;
        font-size: 0.92rem;
      }

      .oferta span {
        display: inline-flex;
        align-items: center;
        min-height: 1.65rem;
        padding: 0 0.5rem;
        border: 1px solid color-mix(in srgb, #8b1e18 35%, #d9cbbd);
        background: color-mix(in srgb, #8b1e18 8%, #fffaf4);
        color: #8b1e18;
        font-size: 0.75rem;
        font-weight: 600;
      }

      .nombre {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: clamp(2.3rem, 5.5vw, 3.5rem);
        font-weight: 700;
        letter-spacing: -0.045em;
        line-height: 0.92;
      }

      h1 {
        margin: 0 0 0.8rem;
        max-width: 17ch;
        font-family: 'Fraunces', serif;
        font-weight: 500;
        font-size: clamp(1.4rem, 3vw, 2rem);
        letter-spacing: -0.03em;
        line-height: 1.18;
      }

      .lead {
        margin: 0 0 1.25rem;
        max-width: 40ch;
        color: #5c4a3e;
        line-height: 1.5;
        font-size: 1.05rem;
      }

      .cta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.7rem;
        align-items: center;
      }

      .btn,
      .btn-sec {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.85rem;
        padding: 0.65rem 1.05rem;
        border-radius: 0;
        text-decoration: none;
        font-weight: 600;
      }

      .btn {
        border: 0;
        background: #8b1e18;
        color: #f7f1e8;
      }

      .btn-sec {
        border: 1px solid #d9cbbd;
        background: rgba(255, 250, 244, 0.9);
        color: #1a0c09;
      }

      .btn:focus-visible,
      .btn-sec:focus-visible,
      .fila:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 2px;
      }

      .nota {
        margin: 0.95rem 0 0;
        font-size: 0.88rem;
        color: #6b5648;
      }

      .tarjeta {
        align-self: center;
        background: #fffaf4;
        border: 1px solid #d9cbbd;
        box-shadow: 0 18px 40px rgba(26, 12, 9, 0.1);
      }

      .tarjeta-cab {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        align-items: flex-start;
        padding: 0.9rem 1rem;
        border-bottom: 1px solid #d9cbbd;
        background: linear-gradient(180deg, #fffaf4, #f7f1e8);
      }

      .kicker {
        margin: 0 0 0.2rem;
        font-size: 0.72rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #8b1e18;
      }

      .tarjeta-cab h2 {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.15rem;
        font-weight: 500;
      }

      .estado {
        display: inline-flex;
        align-items: center;
        min-height: 1.7rem;
        padding: 0 0.55rem;
        border: 1px solid color-mix(in srgb, #8b1e18 35%, #d9cbbd);
        background: color-mix(in srgb, #8b1e18 8%, #fffaf4);
        color: #8b1e18;
        font-size: 0.75rem;
        white-space: nowrap;
      }

      .tarjeta-meta {
        display: grid;
        grid-template-columns: auto 1fr auto 1fr;
        gap: 0.35rem 0.65rem;
        padding: 0.65rem 1rem;
        border-bottom: 1px solid #e6d9cb;
        background: #f7f1e8;
        font-size: 0.8rem;
        color: #6b5648;
      }

      .tarjeta-meta strong {
        color: #1a0c09;
        font-weight: 600;
      }

      .lista {
        display: grid;
      }

      .fila {
        width: 100%;
        display: grid;
        grid-template-columns: 3.6rem 1fr auto;
        gap: 0.7rem;
        text-align: left;
        border: 0;
        border-top: 1px solid #e6d9cb;
        background: transparent;
        color: inherit;
        font: inherit;
        padding: 0.85rem 1rem;
        cursor: pointer;
      }

      .fila:first-child {
        border-top: 0;
      }

      .fila.on {
        background: color-mix(in srgb, #8b1e18 7%, #fffaf4);
        box-shadow: inset 3px 0 0 #8b1e18;
      }

      .hora {
        font-family: 'Fraunces', serif;
        color: #8b1e18;
        font-size: 0.95rem;
        padding-top: 0.1rem;
      }

      .cuerpo {
        display: grid;
        gap: 0.2rem;
      }

      .cuerpo span {
        color: #6b5648;
        font-size: 0.9rem;
        line-height: 1.35;
      }

      .marca {
        color: #8b1e18;
        align-self: center;
        font-size: 0.75rem;
      }

      @keyframes up {
        from {
          opacity: 0;
          transform: translateY(12px);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }

      @media (max-width: 900px) {
        .panel {
          grid-template-columns: 1fr;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .panel {
          animation: none;
          transform: none;
        }
      }
    `,
  ],
})
export class HeroLandingComponent {
  readonly activo = signal(0);
  readonly rutina = [
    {
      id: 'abrir',
      hora: '5:30',
      titulo: 'Abrir con stock claro',
      texto: 'Qué hay en cada sucursal antes de atender el primer cliente.',
    },
    {
      id: 'prep',
      hora: '7:00',
      titulo: 'Preparar con merma a la vista',
      texto: 'Molida o relajada: kilos que entran, kilos que salen y precio sugerido.',
    },
    {
      id: 'cierre',
      hora: '19:00',
      titulo: 'Cerrar en neto',
      texto: 'Ventas, gastos y lo que realmente dejó el día.',
    },
  ];
}
