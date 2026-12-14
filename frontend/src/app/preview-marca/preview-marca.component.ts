import { Component, computed, signal } from '@angular/core';
import { NgClass, NgStyle } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LogoWordmarkComponent } from './logos/logo-wordmark.component';
import { LogoMonogramaComponent } from './logos/logo-monograma.component';
import { LogoBalanzaComponent } from './logos/logo-balanza.component';

type DireccionId = 'oficio' | 'dia-claro' | 'filo';
type MarcaId = 'DíaNeto' | 'KiloVivo' | 'FiloClaro';

interface Direccion {
  id: DireccionId;
  nombre: string;
  psicologia: string;
  layout: string;
  titular: string;
  lead: string;
  cta: string;
  tokens: Record<string, string>;
}

interface MarcaIdea {
  id: MarcaId;
  formula: string;
  porQue: string;
}

@Component({
  selector: 'app-preview-marca',
  standalone: true,
  imports: [NgClass, NgStyle, RouterLink, LogoWordmarkComponent, LogoMonogramaComponent, LogoBalanzaComponent],
  template: `
    <div
      class="preview"
      [ngClass]="['dir-' + direccion().id, 'marca-' + marca()]"
      [ngStyle]="direccion().tokens"
    >
      <header class="barra">
        <div class="barra-izq">
          <strong>Preview marca</strong>
          <span>3 nombres · 3 direcciones visuales · 3 logos</span>
        </div>
        <a routerLink="/" class="volver">Volver al sitio</a>
      </header>

      <section class="selector">
        <h1>Prueba de marca y dirección visual</h1>
        <p class="intro">
          Primero elija el nombre. Luego cambie la barra de dirección: no solo cambia el color — cambia el layout del
          mock, la tipografía y cómo se siente el producto.
        </p>

        <h2 class="sub">1. Ideas de nombre (2 palabras)</h2>
        <div class="marca-tabs" role="tablist" aria-label="Nombres de marca">
          @for (m of marcas; track m.id) {
            <button
              type="button"
              class="marca-tab"
              [class.activa]="marca() === m.id"
              (click)="elegirMarca(m.id)"
            >
              <strong>{{ m.id }}</strong>
              <span>{{ m.formula }}</span>
              <em>{{ m.porQue }}</em>
            </button>
          }
        </div>

        <h2 class="sub">2. Dirección visual (barra)</h2>
        <div class="tabs" role="tablist" aria-label="Direcciones">
          @for (d of direcciones; track d.id) {
            <button
              type="button"
              role="tab"
              class="tab"
              [class.activa]="direccion().id === d.id"
              [attr.aria-selected]="direccion().id === d.id"
              (click)="activar(d.id)"
            >
              <span class="tab-swatches" aria-hidden="true">
                <i [style.background]="d.tokens['--dn-fondo']"></i>
                <i [style.background]="d.tokens['--dn-accent']"></i>
                <i [style.background]="d.tokens['--dn-texto']"></i>
              </span>
              <span class="tab-nombre">{{ d.nombre }}</span>
              <span class="tab-psico">{{ d.psicologia }}</span>
              <span class="tab-layout">Layout: {{ d.layout }}</span>
            </button>
          }
        </div>
        <p class="nota-paleta">
          Activo: <strong>{{ marca() }}</strong> + <strong>{{ direccion().nombre }}</strong> —
          {{ direccion().psicologia }}
        </p>
      </section>

      <section class="mock" [attr.data-layout]="direccion().id" aria-label="Mock de landing">
        @if (direccion().id === 'oficio') {
          <div class="layout-oficio">
            <div class="oficio-nav">
              <app-logo-wordmark [marca]="marca()" color="var(--dn-texto)" accent="var(--dn-accent)" />
              <span>Ingresar</span>
            </div>
            <div class="oficio-hero">
              <p class="marca-grande">{{ marca() }}</p>
              <h2>{{ direccion().titular }}</h2>
              <p class="lead">{{ direccion().lead }}</p>
              <div class="cta">
                <span class="btn">{{ direccion().cta }}</span>
                <span class="link">Ya tengo cuenta</span>
              </div>
            </div>
            <div class="oficio-rail">
              <div><b>Inventario</b><span>Qué hay en cada sucursal</span></div>
              <div><b>Preparación</b><span>Merma y precio sugerido</span></div>
              <div><b>Cierre del día</b><span>Lo neto que quedó</span></div>
            </div>
          </div>
        }

        @if (direccion().id === 'dia-claro') {
          <div class="layout-claro">
            <div class="claro-nav">
              <app-logo-wordmark [marca]="marca()" color="var(--dn-texto)" accent="var(--dn-accent)" />
              <span>Ingresar</span>
            </div>
            <div class="claro-grid">
              <div class="claro-copy">
                <p class="marca-media">{{ marca() }}</p>
                <h2>{{ direccion().titular }}</h2>
                <p class="lead">{{ direccion().lead }}</p>
                <div class="cta">
                  <span class="btn">{{ direccion().cta }}</span>
                  <span class="link">Ya tengo cuenta</span>
                </div>
              </div>
              <aside class="claro-lista">
                <p><b>Inventario</b> — qué hay en cada sucursal</p>
                <p><b>Preparación</b> — merma y precio sugerido</p>
                <p><b>Cierre del día</b> — lo neto que quedó</p>
              </aside>
            </div>
          </div>
        }

        @if (direccion().id === 'filo') {
          <div class="layout-filo">
            <div class="filo-nav">
              <app-logo-monograma color="var(--dn-texto)" accent="var(--dn-accent)" [size]="42" />
              <span>{{ marca() }}</span>
              <span class="spacer"></span>
              <span>Ingresar</span>
            </div>
            <div class="filo-hero">
              <div class="filo-marca-block">
                <app-logo-monograma color="var(--dn-texto)" accent="var(--dn-accent)" [size]="96" />
                <p class="marca-filo">{{ marca() }}</p>
              </div>
              <div class="filo-copy">
                <h2>{{ direccion().titular }}</h2>
                <p class="lead">{{ direccion().lead }}</p>
                <div class="cta">
                  <span class="btn filo-btn">{{ direccion().cta }}</span>
                  <span class="link">Ya tengo cuenta</span>
                </div>
                <ul class="filo-points">
                  <li>Inventario por sucursal</li>
                  <li>Merma con precio sugerido</li>
                  <li>Cierre neto del día</li>
                </ul>
              </div>
            </div>
          </div>
        }
      </section>

      <section class="logos" aria-label="Ideas de logo">
        <h2>3 ideas de logo para {{ marca() }}</h2>
        <p class="intro">Cada logo se adapta al nombre elegido y al acento de la dirección activa.</p>

        <div class="logo-grid">
          <article class="logo-card">
            <h3>1. Wordmark partido</h3>
            <p>Primera palabra liviana, segunda en negrita, punto de acento = claridad del día.</p>
            <div class="logo-variants">
              <div class="superficie clara">
                <app-logo-wordmark [marca]="marca()" color="#1A0C09" accent="var(--dn-accent)" />
              </div>
              <div class="superficie oscura">
                <app-logo-wordmark [marca]="marca()" color="#EFE6D8" accent="var(--dn-accent)" />
              </div>
              <div class="superficie accent">
                <app-logo-wordmark [marca]="marca()" color="#F7F1E8" accent="#F7F1E8" />
              </div>
            </div>
          </article>

          <article class="logo-card">
            <h3>2. Monograma en marco</h3>
            <p>DN / iniciales en caja; la N en acento marca el “filo” del corte.</p>
            <div class="logo-variants">
              <div class="superficie clara">
                <app-logo-monograma color="#1A0C09" accent="var(--dn-accent)" />
              </div>
              <div class="superficie oscura">
                <app-logo-monograma color="#EFE6D8" accent="var(--dn-accent)" />
              </div>
              <div class="superficie accent">
                <app-logo-monograma color="#F7F1E8" accent="#F7F1E8" />
              </div>
            </div>
          </article>

          <article class="logo-card">
            <h3>3. Balanza + sol</h3>
            <p>El peso justo y el día que cierra: inventario + neto en un solo símbolo.</p>
            <div class="logo-variants">
              <div class="superficie clara">
                <app-logo-balanza [marca]="marca()" color="#1A0C09" accent="var(--dn-accent)" />
              </div>
              <div class="superficie oscura">
                <app-logo-balanza [marca]="marca()" color="#EFE6D8" accent="var(--dn-accent)" />
              </div>
              <div class="superficie accent">
                <app-logo-balanza [marca]="marca()" color="#F7F1E8" accent="#F7F1E8" />
              </div>
            </div>
          </article>
        </div>
      </section>

      <section class="decision">
        <h2>Cómo decidir</h2>
        <ol>
          <li>Qué nombre le genera más agrado al decirlo en voz alta.</li>
          <li>Qué dirección visual cambia más la sensación del producto (no solo el color).</li>
          <li>Qué logo se lee mejor a tamaño chico (favicon / ticket).</li>
        </ol>
        <p class="paleta-elegida">
          Selección actual: <strong>{{ marca() }}</strong> · <strong>{{ direccion().nombre }}</strong>
        </p>
      </section>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        font-family: 'Source Sans 3', system-ui, sans-serif;
      }

      .preview {
        min-height: 100vh;
        background: var(--dn-fondo-pagina);
        color: var(--dn-texto-pagina);
      }

      .barra {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.85rem clamp(1rem, 3vw, 2rem);
        border-bottom: 1px solid var(--dn-linea);
        background: var(--dn-superficie);
      }

      .barra-izq {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
      }

      .barra-izq span {
        font-size: 0.85rem;
        opacity: 0.7;
      }

      .volver {
        color: var(--dn-accent);
        text-decoration: none;
        border-bottom: 1px solid color-mix(in srgb, var(--dn-accent) 45%, transparent);
      }

      .selector,
      .logos,
      .decision {
        padding: 1.5rem clamp(1rem, 3vw, 2rem);
        max-width: 1100px;
      }

      h1,
      h2,
      h3,
      .marca-grande,
      .marca-media,
      .marca-filo {
        font-family: 'Fraunces', Georgia, serif;
        font-weight: 500;
        letter-spacing: -0.03em;
      }

      h1 {
        margin: 0 0 0.45rem;
        font-size: clamp(1.55rem, 3vw, 2.1rem);
      }

      .sub {
        margin: 1.4rem 0 0.7rem;
        font-size: 1.15rem;
      }

      .intro {
        margin: 0 0 0.5rem;
        max-width: 54ch;
        opacity: 0.82;
      }

      .marca-tabs,
      .tabs {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 0.75rem;
      }

      .marca-tab,
      .tab {
        display: grid;
        gap: 0.3rem;
        text-align: left;
        padding: 0.9rem;
        border: 1px solid var(--dn-linea);
        border-radius: 10px;
        background: var(--dn-superficie);
        color: inherit;
        cursor: pointer;
        font: inherit;
      }

      .marca-tab.activa,
      .tab.activa {
        border-color: var(--dn-accent);
        box-shadow: inset 0 0 0 1px var(--dn-accent);
      }

      .marca-tab span,
      .tab-psico,
      .tab-layout {
        font-size: 0.86rem;
        opacity: 0.8;
      }

      .marca-tab em {
        font-style: normal;
        font-size: 0.82rem;
        opacity: 0.7;
      }

      .tab-swatches {
        display: flex;
        gap: 0.3rem;
      }

      .tab-swatches i {
        width: 1rem;
        height: 1rem;
        border-radius: 999px;
        border: 1px solid rgba(0, 0, 0, 0.15);
      }

      .tab-nombre {
        font-weight: 700;
      }

      .nota-paleta {
        margin: 1rem 0 0;
      }

      .mock {
        margin: 0.5rem clamp(1rem, 3vw, 2rem) 1rem;
        border-radius: 14px;
        overflow: hidden;
        border: 1px solid var(--dn-linea);
        background: var(--dn-fondo);
        color: var(--dn-texto);
      }

      .cta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.85rem;
        align-items: center;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        min-height: 2.6rem;
        padding: 0.55rem 1rem;
        border-radius: 4px;
        background: var(--dn-accent);
        color: var(--dn-accent-texto);
        font-weight: 600;
      }

      .link {
        border-bottom: 1px solid color-mix(in srgb, var(--dn-texto) 45%, transparent);
      }

      .lead {
        max-width: 36ch;
        line-height: 1.45;
        opacity: 0.88;
      }

      /* Oficio: hero oscuro a sangre, marca enorme, rail inferior */
      .layout-oficio .oficio-nav {
        display: flex;
        justify-content: space-between;
        padding: 1rem 1.25rem;
      }

      .layout-oficio .oficio-hero {
        padding: 2rem 1.25rem 2.4rem;
        background:
          radial-gradient(circle at 85% 10%, color-mix(in srgb, var(--dn-accent) 40%, transparent), transparent 40%),
          linear-gradient(160deg, #0c0504, var(--dn-fondo) 55%);
      }

      .marca-grande {
        margin: 0;
        font-size: clamp(3rem, 10vw, 5.5rem);
        font-weight: 700;
        line-height: 0.88;
        letter-spacing: -0.045em;
      }

      .layout-oficio h2 {
        margin: 1rem 0 0.55rem;
        max-width: 16ch;
        font-size: clamp(1.25rem, 3vw, 1.75rem);
      }

      .oficio-rail {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        border-top: 1px solid color-mix(in srgb, var(--dn-texto) 20%, transparent);
      }

      .oficio-rail div {
        display: grid;
        gap: 0.25rem;
        padding: 1rem;
        border-right: 1px solid color-mix(in srgb, var(--dn-texto) 20%, transparent);
      }

      .oficio-rail div:last-child {
        border-right: 0;
      }

      .oficio-rail span {
        font-size: 0.9rem;
        opacity: 0.75;
      }

      /* Día claro: split, aire, lista lateral */
      .layout-claro {
        background: var(--dn-fondo);
      }

      .claro-nav {
        display: flex;
        justify-content: space-between;
        padding: 1rem 1.25rem;
        border-bottom: 1px solid var(--dn-linea);
      }

      .claro-grid {
        display: grid;
        grid-template-columns: 1.2fr 0.8fr;
        gap: 1.5rem;
        padding: 2rem 1.25rem;
      }

      .marca-media {
        margin: 0;
        font-size: clamp(2.2rem, 5vw, 3.2rem);
        font-weight: 700;
        line-height: 0.95;
      }

      .claro-copy h2 {
        margin: 0.75rem 0 0.5rem;
        font-size: clamp(1.35rem, 3vw, 1.85rem);
        max-width: 18ch;
      }

      .claro-lista {
        border-left: 3px solid var(--dn-accent);
        padding: 0.25rem 0 0.25rem 1rem;
        align-self: center;
      }

      .claro-lista p {
        margin: 0 0 1rem;
        line-height: 1.4;
      }

      .claro-lista p:last-child {
        margin-bottom: 0;
      }

      /* Filo: asimétrico, monograma grande, lista con rayas */
      .layout-filo .filo-nav {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 0.85rem 1.1rem;
        border-bottom: 1px solid color-mix(in srgb, var(--dn-texto) 18%, transparent);
        font-weight: 600;
      }

      .spacer {
        flex: 1;
      }

      .filo-hero {
        display: grid;
        grid-template-columns: 0.7fr 1.3fr;
        gap: 1.5rem;
        padding: 2rem 1.25rem;
      }

      .filo-marca-block {
        display: grid;
        gap: 0.75rem;
        justify-items: start;
        align-content: start;
        border-right: 2px solid var(--dn-accent);
        padding-right: 1rem;
      }

      .marca-filo {
        margin: 0;
        font-size: 1.6rem;
        font-weight: 700;
      }

      .filo-copy h2 {
        margin: 0 0 0.6rem;
        font-size: clamp(1.4rem, 3vw, 1.9rem);
        max-width: 16ch;
        letter-spacing: -0.04em;
      }

      .filo-btn {
        border-radius: 0;
        clip-path: polygon(0 0, 100% 0, 100% 70%, 92% 100%, 0 100%);
      }

      .filo-points {
        margin: 1.4rem 0 0;
        padding: 0;
        list-style: none;
      }

      .filo-points li {
        padding: 0.55rem 0;
        border-top: 1px solid color-mix(in srgb, var(--dn-texto) 20%, transparent);
      }

      .logo-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 1rem;
      }

      .logo-card {
        border: 1px solid var(--dn-linea);
        border-radius: 12px;
        padding: 1rem;
        background: var(--dn-superficie);
      }

      .logo-card h3 {
        margin: 0 0 0.35rem;
        font-size: 1.1rem;
      }

      .logo-card > p {
        margin: 0 0 0.85rem;
        font-size: 0.9rem;
        opacity: 0.75;
        min-height: 2.8em;
      }

      .logo-variants {
        display: grid;
        gap: 0.5rem;
      }

      .superficie {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 92px;
        border-radius: 8px;
        padding: 0.7rem;
      }

      .superficie.clara {
        background: #f7f1e8;
      }

      .superficie.oscura {
        background: #140907;
      }

      .superficie.accent {
        background: var(--dn-accent);
      }

      .decision ol {
        line-height: 1.55;
      }

      .paleta-elegida {
        margin-top: 1rem;
        padding: 0.85rem 1rem;
        border-radius: 8px;
        border: 1px dashed var(--dn-accent);
        background: var(--dn-superficie);
      }

      @media (max-width: 900px) {
        .marca-tabs,
        .tabs,
        .logo-grid,
        .oficio-rail,
        .claro-grid,
        .filo-hero {
          grid-template-columns: 1fr;
        }

        .claro-lista,
        .filo-marca-block {
          border-left: 3px solid var(--dn-accent);
          border-right: 0;
          padding-left: 1rem;
          padding-right: 0;
        }

        .oficio-rail div {
          border-right: 0;
          border-bottom: 1px solid color-mix(in srgb, var(--dn-texto) 20%, transparent);
        }
      }
    `,
  ],
})
export class PreviewMarcaComponent {
  readonly marcas: MarcaIdea[] = [
    {
      id: 'DíaNeto',
      formula: 'día + neto',
      porQue: 'El día del local y lo que realmente queda',
    },
    {
      id: 'KiloVivo',
      formula: 'kilo + vivo',
      porQue: 'El stock al día, no el cuaderno muerto',
    },
    {
      id: 'FiloClaro',
      formula: 'filo + claro',
      porQue: 'Corte preciso y decisiones sin niebla',
    },
  ];

  readonly direcciones: Direccion[] = [
    {
      id: 'oficio',
      nombre: 'A — Oficio',
      psicologia: 'Gremio · serio · pertenencia',
      layout: 'Hero oscuro + rail inferior',
      titular: 'Deje de cerrar el día a ciegas',
      lead: 'Inventario, merma de preparación y lo neto que dejó el local. El costo lo ve solo el dueño.',
      cta: 'Probar en mi local',
      tokens: {
        '--dn-fondo-pagina': '#efe6d8',
        '--dn-texto-pagina': '#140907',
        '--dn-superficie': '#f7f1e8',
        '--dn-linea': '#d9cbbd',
        '--dn-fondo': '#140907',
        '--dn-texto': '#efe6d8',
        '--dn-accent': '#6b1410',
        '--dn-accent-texto': '#f7f1e8',
      },
    },
    {
      id: 'dia-claro',
      nombre: 'B — Día claro',
      psicologia: 'Alivio · orden · moderno',
      layout: 'Split + lista lateral',
      titular: 'El local ordenado desde el ingreso hasta el cierre',
      lead: 'Vea qué hay, qué se preparó y qué quedó en neto. Sin cuaderno y sin sorpresas al final del día.',
      cta: 'Organizar mi carnicería',
      tokens: {
        '--dn-fondo-pagina': '#f3ebe1',
        '--dn-texto-pagina': '#1a0c09',
        '--dn-superficie': '#fffaf4',
        '--dn-linea': '#d9cbbd',
        '--dn-fondo': '#f7f1e8',
        '--dn-texto': '#1a0c09',
        '--dn-accent': '#8b1e18',
        '--dn-accent-texto': '#f7f1e8',
      },
    },
    {
      id: 'filo',
      nombre: 'C — Filo',
      psicologia: 'Precisión · innovación · herramienta',
      layout: 'Monograma + bloque asimétrico',
      titular: 'Control afilado del kilo y de la caja',
      lead: 'Menos ruido visual. Más señal: stock, merma sugerida y cierre neto en una sola vista.',
      cta: 'Empezar con precisión',
      tokens: {
        '--dn-fondo-pagina': '#2a2e35',
        '--dn-texto-pagina': '#f4eee6',
        '--dn-superficie': '#1c1f24',
        '--dn-linea': '#3a4048',
        '--dn-fondo': '#1c1f24',
        '--dn-texto': '#f4eee6',
        '--dn-accent': '#b81c1c',
        '--dn-accent-texto': '#f4eee6',
      },
    },
  ];

  private readonly idDir = signal<DireccionId>('oficio');
  private readonly idMarca = signal<MarcaId>('DíaNeto');

  readonly direccion = computed(
    () => this.direcciones.find((d) => d.id === this.idDir()) ?? this.direcciones[0]
  );
  readonly marca = computed(() => this.idMarca());

  activar(id: DireccionId) {
    this.idDir.set(id);
  }

  elegirMarca(id: MarcaId) {
    this.idMarca.set(id);
  }
}
