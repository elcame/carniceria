import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  AfterViewChecked,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TutorialPaso } from '../tutorial.types';

type Hueco = { top: number; left: number; width: number; height: number };

@Component({
  selector: 'app-tutorial-nube',
  standalone: true,
  template: `
    <div class="capa">
      @if (hueco(); as h) {
        <div class="bloquea arriba" [style.height.px]="Math.max(0, h.top)"></div>
        <div
          class="bloquea izquierda"
          [style.top.px]="h.top"
          [style.height.px]="h.height"
          [style.width.px]="Math.max(0, h.left)"
        ></div>
        <div
          class="bloquea derecha"
          [style.top.px]="h.top"
          [style.height.px]="h.height"
          [style.left.px]="h.left + h.width"
        ></div>
        <div class="bloquea abajo" [style.top.px]="h.top + h.height"></div>
        <div
          class="marco"
          [style.top.px]="h.top"
          [style.left.px]="h.left"
          [style.width.px]="h.width"
          [style.height.px]="h.height"
        ></div>
      } @else {
        <div class="bloquea total"></div>
      }

      <div
        #dialogo
        class="nube"
        [class.fija]="paso()?.interactivo"
        role="dialog"
        [attr.aria-modal]="paso()?.interactivo ? 'false' : 'true'"
        [attr.aria-labelledby]="tituloId"
        [attr.aria-describedby]="textoId"
        [style.top.px]="paso()?.interactivo ? null : pos().top"
        [style.left.px]="paso()?.interactivo ? null : pos().left"
      >
        <header class="guia">
          <div class="marca" aria-hidden="true">?</div>
          <div class="guia__texto">
            <p class="nombre">Ayuda</p>
            <p class="rol">DíaNeto</p>
          </div>
          <button type="button" class="cerrar" (click)="saltar.emit()" aria-label="Cerrar ayuda">×</button>
        </header>

        <div class="progreso" aria-hidden="true">
          <span [style.width.%]="total() ? (numero() / total()) * 100 : 0"></span>
        </div>
        <p class="contador" aria-live="polite">Paso {{ numero() }} de {{ total() }}</p>
        <h2 [id]="tituloId">{{ paso()?.titulo }}</h2>
        <p [id]="textoId" class="mensaje">{{ paso()?.texto }}</p>

        @if (paso()?.accion && !puedeAvanzar()) {
          <p class="pista" role="status">Si lo guarda, Siguiente se activa. Si no, use Saltar paso.</p>
        }
        @if (paso()?.accion && puedeAvanzar()) {
          <p class="ok" role="status">Quedó guardado. Puede seguir.</p>
        }

        <div class="acciones">
          <button type="button" class="btn-sec" (click)="anterior.emit()" [disabled]="numero() <= 1">Atrás</button>
          @if (numero() < total()) {
            <button type="button" class="btn-sec" (click)="saltarPaso.emit()">Saltar paso</button>
          }
          <button
            #siguienteBtn
            type="button"
            class="btn"
            (click)="siguiente.emit()"
            [disabled]="!puedeAvanzar()"
          >
            {{ numero() >= total() ? 'Listo' : 'Siguiente' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .capa {
        position: fixed;
        inset: 0;
        z-index: 80;
        pointer-events: none;
      }
      .bloquea {
        position: absolute;
        background: rgba(26, 12, 9, 0.4);
        pointer-events: auto;
      }
      .bloquea.total,
      .bloquea.arriba {
        left: 0;
        right: 0;
        top: 0;
      }
      .bloquea.abajo {
        left: 0;
        right: 0;
        bottom: 0;
      }
      .bloquea.izquierda {
        left: 0;
      }
      .bloquea.derecha {
        right: 0;
      }
      .marco {
        position: absolute;
        border: 2px solid #c45c52;
        border-radius: 12px;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.25);
        pointer-events: none;
        z-index: 1;
      }
      .nube {
        position: absolute;
        z-index: 2;
        width: min(23rem, calc(100vw - 2rem));
        background: linear-gradient(165deg, #fffaf6 0%, #f8efe8 100%);
        color: #1a0c09;
        border: 1px solid #e2cfc4;
        border-radius: 18px;
        box-shadow: 0 18px 42px rgba(90, 40, 30, 0.18);
        padding: 1rem 1.1rem 1.05rem;
        pointer-events: auto;
      }
      .nube.fija {
        top: auto;
        left: auto;
        right: 1rem;
        bottom: 1rem;
      }
      .guia {
        display: flex;
        align-items: center;
        gap: 0.7rem;
        margin-bottom: 0.75rem;
      }
      .guia__texto {
        min-width: 0;
        flex: 1;
      }
      .marca {
        width: 2.4rem;
        height: 2.4rem;
        border-radius: 999px;
        display: grid;
        place-items: center;
        background: #8b1e18;
        color: #fff7f2;
        font-family: 'Fraunces', serif;
        font-size: 1.35rem;
        line-height: 1;
        flex-shrink: 0;
      }
      .cerrar {
        border: 0;
        background: transparent;
        color: #7a5a4e;
        font-size: 1.45rem;
        line-height: 1;
        width: 2rem;
        height: 2rem;
        border-radius: 999px;
        cursor: pointer;
      }
      .cerrar:hover {
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
      }
      .cerrar:focus-visible {
        outline: 2px solid #c45c52;
        outline-offset: 2px;
      }
      .nombre {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.15rem;
        color: #8b1e18;
      }
      .rol {
        margin: 0.05rem 0 0;
        font-size: 0.82rem;
        color: #7a5a4e;
      }
      .progreso {
        height: 4px;
        border-radius: 999px;
        background: #ead9d0;
        overflow: hidden;
        margin-bottom: 0.7rem;
      }
      .progreso span {
        display: block;
        height: 100%;
        background: #8b1e18;
        border-radius: inherit;
      }
      .contador {
        margin: 0 0 0.25rem;
        font-size: 0.78rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #c45c52;
      }
      h2 {
        margin: 0 0 0.45rem;
        font-family: 'Fraunces', serif;
        font-size: 1.28rem;
        font-weight: 500;
        color: #3a1f18;
      }
      .mensaje {
        margin: 0 0 0.65rem;
        color: #5c4338;
        line-height: 1.5;
        font-size: 0.98rem;
      }
      .pista {
        margin: 0 0 0.85rem;
        padding: 0.55rem 0.7rem;
        background: #fff3ec;
        border-left: 3px solid #c45c52;
        color: #7a4538;
        font-size: 0.9rem;
      }
      .ok {
        margin: 0 0 0.85rem;
        padding: 0.55rem 0.7rem;
        background: #eef6ef;
        border-left: 3px solid #3d7a4a;
        color: #2f5d3a;
        font-size: 0.9rem;
      }
      .acciones {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        justify-content: flex-end;
      }
      .btn,
      .btn-sec {
        min-height: 2.75rem;
        padding: 0.45rem 1rem;
        border-radius: 999px;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .btn {
        border: 0;
        background: linear-gradient(180deg, #a52822, #8b1e18);
        color: #fff7f2;
      }
      .btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .btn-sec {
        border: 1px solid #e0c8bc;
        background: #fff8f4;
        color: #5c4338;
      }
      .btn:focus-visible,
      .btn-sec:focus-visible {
        outline: 2px solid #c45c52;
        outline-offset: 2px;
      }
      .btn-sec:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }
    `,
  ],
})
export class TutorialNubeComponent implements AfterViewChecked, OnDestroy {
  readonly Math = Math;
  readonly paso = input<TutorialPaso | null>(null);
  readonly numero = input(1);
  readonly total = input(1);
  readonly puedeAvanzar = input(true);
  readonly siguiente = output<void>();
  readonly anterior = output<void>();
  readonly saltarPaso = output<void>();
  readonly saltar = output<void>();

  readonly dialogo = viewChild<ElementRef<HTMLElement>>('dialogo');
  readonly siguienteBtn = viewChild<ElementRef<HTMLButtonElement>>('siguienteBtn');

  readonly tituloId = 'tutorial-titulo';
  readonly textoId = 'tutorial-texto';
  readonly pos = signal({ top: 80, left: 24 });
  readonly hueco = signal<Hueco | null>(null);

  private focused = false;

  constructor() {
    effect(() => {
      this.paso();
      this.numero();
      this.focused = false;
      setTimeout(() => this.reposition(), 50);
      setTimeout(() => this.reposition(), 200);
    });
  }

  ngAfterViewChecked() {
    if (this.paso()?.interactivo) return;
    if (!this.focused && this.siguienteBtn()) {
      this.siguienteBtn()?.nativeElement.focus();
      this.focused = true;
    }
  }

  ngOnDestroy() {
    this.anclaEl()?.focus?.();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(ev: KeyboardEvent) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      this.saltar.emit();
      return;
    }
    if (this.paso()?.interactivo) return;
    if (ev.key !== 'Tab') return;
    const root = this.dialogo()?.nativeElement;
    if (!root) return;
    const focusables = Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (ev.shiftKey && document.activeElement === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault();
      first.focus();
    }
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onLayout() {
    this.reposition();
  }

  private anclaEl(): HTMLElement | null {
    const id = this.paso()?.ancla;
    if (!id) return null;
    return document.querySelector(`[data-tour="${id}"]`);
  }

  private reposition() {
    const el = this.anclaEl();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (el) {
      if (!this.paso()?.interactivo) {
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      } else {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      }
      const r = el.getBoundingClientRect();
      const pad = 8;
      this.hueco.set({
        top: Math.max(0, r.top - pad),
        left: Math.max(0, r.left - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      });
      if (!this.paso()?.interactivo) {
        const nubeW = Math.min(368, window.innerWidth - 32);
        let top = r.bottom + 14;
        let left = Math.min(Math.max(16, r.left), window.innerWidth - nubeW - 16);
        if (top + 260 > window.innerHeight) {
          top = Math.max(16, r.top - 270);
        }
        this.pos.set({ top, left });
      }
    } else {
      this.hueco.set(null);
      this.pos.set({
        top: Math.max(72, window.innerHeight / 2 - 150),
        left: Math.max(16, window.innerWidth / 2 - 184),
      });
    }
  }
}
