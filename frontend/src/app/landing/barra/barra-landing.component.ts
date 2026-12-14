import { Component, HostListener, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoMonogramaComponent } from '../../marca/logo-monograma.component';

@Component({
  selector: 'app-barra-landing',
  standalone: true,
  imports: [RouterLink, LogoMonogramaComponent],
  template: `
    <div class="aviso" role="note">
      <p>
        <span class="aviso-tag">Prueba gratis</span>
        Sin tarjeta · para carnicerías en Colombia
      </p>
      <a routerLink="/registro">Empezar prueba gratis</a>
    </div>

    <div class="shell" [class.scrolled]="scrolled()">
      <header class="barra">
        <div class="izquierda">
          <a routerLink="/" class="brand" aria-label="DíaNeto, ir al inicio">
            <app-logo-monograma [size]="28" color="#1A0C09" accent="#8B1E18" />
            <span class="brand-text">
              <strong>DíaNeto</strong>
              <small>control del local</small>
            </span>
          </a>
          <span class="chip" aria-hidden="true">Colombia</span>
        </div>

        <button
          type="button"
          class="menu-btn"
          [attr.aria-expanded]="abierto()"
          aria-controls="nav-landing"
          (click)="abierto.set(!abierto())"
        >
          <span class="sr">{{ abierto() ? 'Cerrar menú' : 'Abrir menú' }}</span>
          <span aria-hidden="true">{{ abierto() ? '✕' : '☰' }}</span>
        </button>

        <nav id="nav-landing" class="nav" [class.on]="abierto()" aria-label="Módulos del producto">
          <div class="modulos" role="list">
            <a href="#inicio" role="listitem" (click)="ir()">Inicio</a>
            <a href="#funcion" role="listitem" (click)="ir()">Operación</a>
            <a href="#dueno" role="listitem" (click)="ir()">Dueño</a>
            <a href="#preguntas" role="listitem" (click)="ir()">Soporte</a>
            <details class="mas" [open]="masAbierto()" (toggle)="onMas($event)">
              <summary>Módulos</summary>
              <div class="mas-panel" role="group" aria-label="Más módulos">
                <a href="#resuelve" (click)="irMas()">Problema</a>
                <a href="#jornada" (click)="irMas()">Jornada</a>
                <a href="#impresion" (click)="irMas()">Impresión</a>
              </div>
            </details>
          </div>

          <div class="nav-acciones">
            <a routerLink="/ingresar" class="btn-sec" (click)="ir()">Ingresar</a>
            <a routerLink="/registro" class="btn" (click)="ir()">Probar gratis</a>
          </div>
        </nav>
      </header>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .aviso {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        padding: 0.4rem clamp(1rem, 3vw, 2rem);
        background: #1a0c09;
        color: #f7f1e8;
        font-size: 0.86rem;
      }

      .aviso p {
        margin: 0;
        display: flex;
        align-items: center;
        gap: 0.55rem;
        flex-wrap: wrap;
      }

      .aviso-tag {
        display: inline-flex;
        align-items: center;
        min-height: 1.4rem;
        padding: 0 0.45rem;
        border: 1px solid rgba(247, 241, 232, 0.28);
        color: #f0c9c4;
        font-size: 0.72rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      .aviso a {
        color: #f0c9c4;
        text-decoration: underline;
        text-underline-offset: 0.18em;
        min-height: 2.5rem;
        display: inline-flex;
        align-items: center;
      }

      .aviso a:focus-visible {
        outline: 2px solid #f7f1e8;
        outline-offset: 3px;
      }

      .shell {
        position: sticky;
        top: 0;
        z-index: 40;
        background: rgba(255, 250, 244, 0.96);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid #d9cbbd;
      }

      .shell.scrolled {
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.08);
      }

      .barra {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        width: min(1180px, 100%);
        margin: 0 auto;
        padding: 0.55rem clamp(1rem, 3vw, 2rem);
        min-height: 4rem;
      }

      .izquierda {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        text-decoration: none;
        color: #1a0c09;
        min-height: 2.75rem;
      }

      .brand:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 3px;
      }

      .brand-text {
        display: grid;
        line-height: 1.05;
      }

      .brand-text strong {
        font-family: 'Fraunces', serif;
        font-size: 1.12rem;
        letter-spacing: -0.03em;
      }

      .brand-text small {
        font-size: 0.7rem;
        color: #6b5648;
      }

      .chip {
        display: inline-flex;
        align-items: center;
        min-height: 1.7rem;
        padding: 0 0.55rem;
        border: 1px solid #d9cbbd;
        background: #f7f1e8;
        color: #5c4a3e;
        font-size: 0.72rem;
        letter-spacing: 0.02em;
      }

      .menu-btn {
        display: none;
        border: 1px solid #d9cbbd;
        background: #fffaf4;
        color: #1a0c09;
        min-width: 2.75rem;
        min-height: 2.75rem;
        font: inherit;
        cursor: pointer;
      }

      .menu-btn:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 2px;
      }

      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        border: 0;
      }

      .nav {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }

      .modulos {
        display: flex;
        align-items: center;
        gap: 0.15rem;
        padding: 0.2rem;
        border: 1px solid #d9cbbd;
        background: #f7f1e8;
      }

      .modulos > a,
      .mas summary {
        color: #1a0c09;
        text-decoration: none;
        font-size: 0.9rem;
        min-height: 2.35rem;
        display: inline-flex;
        align-items: center;
        padding: 0 0.75rem;
        cursor: pointer;
        background: transparent;
        border: 0;
        font: inherit;
      }

      .modulos > a:hover,
      .modulos > a:focus-visible,
      .mas summary:hover,
      .mas summary:focus-visible {
        background: #fffaf4;
        color: #8b1e18;
      }

      .modulos > a:focus-visible,
      .mas summary:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 1px;
      }

      .mas {
        position: relative;
      }

      .mas summary {
        list-style: none;
      }

      .mas summary::-webkit-details-marker {
        display: none;
      }

      .mas summary::after {
        content: '▾';
        margin-left: 0.3rem;
        font-size: 0.7rem;
      }

      .mas-panel {
        position: absolute;
        top: calc(100% + 0.45rem);
        right: 0;
        min-width: 12rem;
        display: grid;
        background: #fffaf4;
        border: 1px solid #d9cbbd;
        box-shadow: 0 14px 30px rgba(26, 12, 9, 0.12);
        padding: 0.3rem;
        z-index: 5;
      }

      .mas-panel a {
        color: #1a0c09;
        text-decoration: none;
        padding: 0.7rem 0.75rem;
        min-height: 2.75rem;
        display: flex;
        align-items: center;
      }

      .mas-panel a:hover,
      .mas-panel a:focus-visible {
        background: #f7f1e8;
        color: #8b1e18;
      }

      .nav-acciones {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }

      .btn,
      .btn-sec {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.5rem;
        padding: 0.4rem 0.95rem;
        border-radius: 0;
        text-decoration: none;
        font-weight: 600;
        font-size: 0.9rem;
      }

      .btn {
        border: 0;
        background: #8b1e18;
        color: #f7f1e8;
      }

      .btn-sec {
        border: 1px solid #d9cbbd;
        background: #fffaf4;
        color: #1a0c09;
      }

      .btn:focus-visible,
      .btn-sec:focus-visible {
        outline: 2px solid #8b1e18;
        outline-offset: 2px;
      }

      @media (max-width: 980px) {
        .chip {
          display: none;
        }

        .aviso {
          flex-direction: column;
          align-items: flex-start;
          gap: 0.15rem;
        }

        .menu-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .nav {
          display: none;
          position: absolute;
          left: 0;
          right: 0;
          top: 100%;
          flex-direction: column;
          align-items: stretch;
          gap: 0.75rem;
          padding: 0.75rem 1rem 1rem;
          background: #fffaf4;
          border-bottom: 1px solid #d9cbbd;
          max-height: calc(100svh - 4rem);
          overflow: auto;
        }

        .nav.on {
          display: flex;
        }

        .modulos {
          flex-direction: column;
          align-items: stretch;
          gap: 0.15rem;
        }

        .mas-panel {
          position: static;
          box-shadow: none;
          border: 0;
          background: transparent;
          padding: 0 0 0.35rem 0.75rem;
        }

        .nav-acciones {
          flex-direction: column;
          align-items: stretch;
        }
      }
    `,
  ],
})
export class BarraLandingComponent {
  readonly abierto = signal(false);
  readonly scrolled = signal(false);
  readonly masAbierto = signal(false);

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 40);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.abierto.set(false);
    this.masAbierto.set(false);
  }

  ir() {
    this.abierto.set(false);
    this.masAbierto.set(false);
  }

  irMas() {
    this.ir();
  }

  onMas(event: Event) {
    const el = event.target as HTMLDetailsElement;
    this.masAbierto.set(el.open);
  }
}
