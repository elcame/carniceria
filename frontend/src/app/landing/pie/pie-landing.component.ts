import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoMonogramaComponent } from '../../marca/logo-monograma.component';

@Component({
  selector: 'app-pie-landing',
  standalone: true,
  imports: [RouterLink, LogoMonogramaComponent],
  template: `
    <footer class="pie">
      <div class="grid">
        <div>
          <div class="brand">
            <app-logo-monograma [size]="30" color="#F7F1E8" accent="#C45C52" />
            <div>
              <strong>DíaNeto</strong>
              <span>Software para carnicerías en Colombia · prueba gratis</span>
            </div>
          </div>
        </div>
        <nav aria-label="Secciones del producto">
          <p id="pie-producto">Producto</p>
          <a href="#resuelve">El problema</a>
          <a href="#jornada">La jornada</a>
          <a href="#funcion">Cómo funciona</a>
          <a href="#dueno">Para el dueño</a>
          <a href="#impresion">Impresión</a>
        </nav>
        <nav aria-label="Cuenta">
          <p id="pie-cuenta">Cuenta</p>
          <a routerLink="/registro">Prueba gratis</a>
          <a routerLink="/ingresar">Ingresar</a>
          <a href="#preguntas">Preguntas</a>
        </nav>
      </div>
      <p class="copy">DíaNeto · inventario, merma y neto del día para carnicerías en Colombia</p>
    </footer>
  `,
  styles: [
    `
      .pie {
        background: #1a0c09;
        color: #f7f1e8;
        padding: 2.5rem clamp(1rem, 4vw, 2.5rem) 2rem;
      }

      .grid {
        display: grid;
        grid-template-columns: 1.4fr 1fr 1fr;
        gap: 1.5rem;
        width: min(1080px, 100%);
        margin: 0 auto 1.75rem;
      }

      .brand {
        display: flex;
        gap: 0.65rem;
        align-items: flex-start;
      }

      .brand strong {
        display: block;
        font-family: 'Fraunces', serif;
        font-size: 1.25rem;
      }

      .brand span {
        display: block;
        margin-top: 0.25rem;
        color: #d5c4b4;
        font-size: 0.9rem;
        max-width: 28ch;
        line-height: 1.4;
      }

      nav {
        display: grid;
        gap: 0.2rem;
        align-content: start;
      }

      nav p {
        margin: 0 0 0.35rem;
        font-family: 'Fraunces', serif;
        color: #f0c9c4;
      }

      nav a {
        color: #e8d8c8;
        text-decoration: none;
        font-size: 0.95rem;
        min-height: 2.5rem;
        display: inline-flex;
        align-items: center;
      }

      nav a:hover,
      nav a:focus-visible {
        color: #fff;
      }

      nav a:focus-visible {
        outline: 2px solid #f7f1e8;
        outline-offset: 2px;
      }

      .copy {
        width: min(1080px, 100%);
        margin: 0 auto;
        padding-top: 1rem;
        border-top: 1px solid rgba(247, 241, 232, 0.15);
        color: #b7a697;
        font-size: 0.85rem;
      }

      @media (max-width: 800px) {
        .grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class PieLandingComponent {}
