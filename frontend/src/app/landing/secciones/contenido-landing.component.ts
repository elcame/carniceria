import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-contenido-landing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section id="resuelve" class="sec" aria-labelledby="titulo-resuelve">
      <div class="wrap bloque">
        <figure class="foto">
          <img
            src="/seccion-resuelve.jpg"
            alt="Carnicería de barrio en Colombia: azulejos, carne colgada, balanza y cuaderno de ventas en el mostrador."
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
          />
          <figcaption class="tarjeta pie-foto">
            <header class="tarjeta-cab compacta">
              <div>
                <p class="kicker">En el local</p>
                <h3>El cuaderno ya no alcanza</h3>
              </div>
              <span class="badge neutro">Colombia</span>
            </header>
            <p>
              En carnicerías de barrio faltan kilos, se pierde la merma y el cierre queda a ojo. DíaNeto ordena eso sin
              cambiar el ritmo del mostrador.
            </p>
          </figcaption>
        </figure>
        <div class="texto">
          <h2 id="titulo-resuelve">El cuaderno no alcanza cuando la carnicería crece en Colombia</h2>
          <p>
            Un dueño no pierde plata solo en la venta mal cobrada. La pierde en kilos sin registrar, preparaciones sin
            merma y un cierre armado de memoria entre sucursales.
          </p>
          <div class="comparar">
            <article class="tarjeta" aria-labelledby="sin-titulo">
              <header class="tarjeta-cab">
                <div>
                  <p class="kicker">Método actual</p>
                  <h3 id="sin-titulo">Con cuaderno o WhatsApp</h3>
                </div>
                <span class="badge neutro">Sin control</span>
              </header>
              <ul class="filas">
                <li>El stock de otra sucursal no se ve al momento.</li>
                <li>La molida “sale” y nadie anota cuánto se fue en merma.</li>
                <li>El cajero vende; el dueño se entera tarde.</li>
                <li>Al cerrar hay números, pero no un neto confiable.</li>
              </ul>
            </article>
            <article class="tarjeta destaca" aria-labelledby="con-titulo">
              <header class="tarjeta-cab">
                <div>
                  <p class="kicker">Con DíaNeto</p>
                  <h3 id="con-titulo">Operación ordenada</h3>
                </div>
                <span class="badge">Recomendado</span>
              </header>
              <ul class="filas">
                <li>Inventario por sucursal, con ingreso al local que usted elija.</li>
                <li>Preparación que baja cortes, sube el preparado y deja la merma.</li>
                <li>Precio sugerido solo para el dueño; el cajero ve el de venta.</li>
                <li>Resultado del día: ventas vigentes, costo y gastos.</li>
              </ul>
            </article>
          </div>
        </div>
      </div>
    </section>

    <section id="jornada" class="sec tono" aria-labelledby="titulo-jornada">
      <div class="wrap bloque invertido">
        <figure class="foto">
          <img
            src="/seccion-jornada.jpg"
            alt="Fachada de carnicería colombiana al amanecer, con cortina semiabierta y carne a la vista."
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
          />
          <figcaption class="tarjeta pie-foto">
            <header class="tarjeta-cab compacta">
              <div>
                <p class="kicker">Apertura</p>
                <h3>Antes del primer cliente</h3>
              </div>
              <span class="badge">Jornada</span>
            </header>
            <p>Abrir, entrar mercancía en pesos y saber qué hay en cada sucursal antes de atender.</p>
          </figcaption>
        </figure>
        <div class="texto">
          <h2 id="titulo-jornada">Una jornada de carnicería colombiana, de punta a punta</h2>
          <p>
            DíaNeto acompaña el ritmo del oficio: abrir temprano, preparar, vender por kilo e imprimir el ticket en la
            térmica del local.
          </p>
          <ol class="jornada">
            @for (paso of pasos; track paso.id) {
              <li class="tarjeta paso">
                <header class="tarjeta-cab compacta">
                  <span class="hora">{{ paso.hora }}</span>
                  <h3>{{ paso.titulo }}</h3>
                </header>
                <p>{{ paso.texto }}</p>
              </li>
            }
          </ol>
        </div>
      </div>
    </section>

    <section id="funcion" class="sec" aria-labelledby="titulo-funcion">
      <div class="wrap bloque">
        <figure class="foto">
          <img
            src="/seccion-funcion.jpg"
            alt="Carnicero en Colombia preparando molida con balanza romana y bandejas sobre la mesa."
            width="1200"
            height="900"
            loading="lazy"
            decoding="async"
          />
          <figcaption class="tarjeta pie-foto">
            <header class="tarjeta-cab compacta">
              <div>
                <p class="kicker">Preparación</p>
                <h3>Merma a la vista</h3>
              </div>
              <span class="badge">Molida</span>
            </header>
            <p>Cuando hace molida o relajada: anote lo que entró, lo que salió y cuánto se fue en merma.</p>
          </figcaption>
        </figure>
        <div class="texto">
          <h2 id="titulo-funcion">Cómo funciona en el mostrador</h2>
          <p>Tres módulos. Elija uno y vea el detalle con ejemplo en kilos y pesos colombianos.</p>
          <div class="tarjeta flujo">
            <header class="tarjeta-cab">
              <div>
                <p class="kicker">Flujo operativo</p>
                <h3>Módulos del día</h3>
              </div>
              <span class="badge">Interactivo</span>
            </header>
            <div class="flujo-cuerpo">
              <div class="flujo-nav" role="tablist" aria-label="Momentos del flujo" (keydown)="onTabKey($event)">
                @for (p of flujos; track p.id; let i = $index) {
                  <button
                    type="button"
                    class="tab"
                    role="tab"
                    [id]="'tab-' + p.id"
                    [attr.aria-selected]="flujo() === i"
                    [attr.aria-controls]="'panel-' + p.id"
                    [tabIndex]="flujo() === i ? 0 : -1"
                    [class.on]="flujo() === i"
                    (click)="flujo.set(i)"
                  >
                    {{ p.nombre }}
                  </button>
                }
              </div>
              <div
                class="flujo-panel"
                role="tabpanel"
                [id]="'panel-' + flujos[flujo()].id"
                [attr.aria-labelledby]="'tab-' + flujos[flujo()].id"
                tabindex="0"
              >
                <h3>{{ flujos[flujo()].titulo }}</h3>
                <p>{{ flujos[flujo()].texto }}</p>
                <p class="ejemplo"><strong>Ejemplo:</strong> {{ flujos[flujo()].ejemplo }}</p>
                <a routerLink="/registro" class="btn">Probar gratis este flujo</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="dueno" class="sec tono" aria-labelledby="titulo-dueno">
      <div class="wrap bloque invertido">
        <figure class="foto">
          <img
            src="/seccion-dueno.jpg"
            alt="Dueño de carnicería en Colombia revisando números mientras atienden en el mostrador."
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
          />
          <figcaption class="tarjeta pie-foto">
            <header class="tarjeta-cab compacta">
              <div>
                <p class="kicker">Para el dueño</p>
                <h3>Neto y costo privados</h3>
              </div>
              <span class="badge">Privado</span>
            </header>
            <p>Usted mira el neto y el costo; quien cobra sigue vendiendo sin ver lo del negocio.</p>
          </figcaption>
        </figure>
        <div class="texto">
          <h2 id="titulo-dueno">Control del dueño, ritmo del cajero</h2>
          <p>
            DíaNeto no es un Excel compartido. Separa lo que debe ver quien cobra de lo que solo le sirve a quien pone
            el capital en la carnicería.
          </p>
          <div class="dueno-grid">
            <article class="tarjeta">
              <header class="tarjeta-cab">
                <div>
                  <p class="kicker">Rol dueño</p>
                  <h3>Visibilidad completa</h3>
                </div>
                <span class="badge">Privado</span>
              </header>
              <ul class="filas">
                <li>Costo promedio por producto y sucursal</li>
                <li>Precio sugerido al preparar (solo carne; el trabajo lo cobra usted)</li>
                <li>Gastos: nómina, luz, arriendo, agua u otros</li>
                <li>Resultado por sucursal o por todas en un rango de fechas</li>
                <li>Alta de cajeros y asignación a locales</li>
              </ul>
            </article>
            <article class="tarjeta">
              <header class="tarjeta-cab">
                <div>
                  <p class="kicker">Rol cajero</p>
                  <h3>Operación en mostrador</h3>
                </div>
                <span class="badge neutro">Limitado</span>
              </header>
              <ul class="filas">
                <li>Vender en su sucursal activa</li>
                <li>Usar el precio del catálogo o ajustarlo en esa venta</li>
                <li>Imprimir o reimprimir el recibo</li>
                <li>Anular ventas del día con motivo</li>
                <li>Sin ver costos ni el resultado del negocio</li>
              </ul>
            </article>
          </div>
        </div>
      </div>
    </section>

    <section id="impresion" class="sec" aria-labelledby="titulo-impresion">
      <div class="wrap bloque">
        <figure class="foto">
          <img
            src="/seccion-impresion.jpg"
            alt="Impresora térmica en el mostrador de una carnicería colombiana, junto a la balanza."
            width="1200"
            height="900"
            loading="lazy"
            decoding="async"
          />
          <figcaption class="tarjeta pie-foto">
            <header class="tarjeta-cab compacta">
              <div>
                <p class="kicker">Punto de venta</p>
                <h3>Ticket en el local</h3>
              </div>
              <span class="badge neutro">Windows</span>
            </header>
            <p>El recibo sale en la térmica del computador del local: 80 mm, 58 mm o carta, con totales en pesos.</p>
          </figcaption>
        </figure>
        <div class="texto">
          <h2 id="titulo-impresion">Impresión en el computador del local</h2>
          <p>
            El navegador no ve la impresora USB. Por eso DíaNeto corre en el punto de venta, lista las impresoras de
            Windows y manda el ticket al spooler.
          </p>
          <div class="tarjeta">
            <header class="tarjeta-cab">
              <div>
                <p class="kicker">Punto de venta</p>
                <h3>Configuración de impresión</h3>
              </div>
              <span class="badge neutro">Windows</span>
            </header>
            <ul class="impresion-lista">
              <li>
                <strong>Formatos</strong>
                <span>Ticket 80 mm (predeterminado), ticket 58 mm u hoja carta.</span>
              </li>
              <li>
                <strong>Contenido</strong>
                <span>Consecutivo, NIT o documento, sucursal, cajero, detalle y total en pesos.</span>
              </li>
              <li>
                <strong>Por máquina</strong>
                <span>Cada sucursal elige la impresora de su propio Windows; el formato queda en la sucursal.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section id="preguntas" class="sec tono" aria-labelledby="titulo-preguntas">
      <div class="wrap faq-wrap">
        <div class="cab">
          <h2 id="titulo-preguntas">Preguntas que hace el dueño antes de empezar</h2>
          <p>Respuestas cortas sobre sucursales, costos, impresión y factura electrónica.</p>
        </div>
        <div class="tarjeta faq" role="list">
          <header class="tarjeta-cab">
            <div>
              <p class="kicker">Centro de ayuda</p>
              <h3>Preguntas frecuentes</h3>
            </div>
            <span class="badge neutro">{{ preguntas.length }} temas</span>
          </header>
          @for (q of preguntas; track q.p; let i = $index) {
            <div class="faq-item" role="listitem">
              <h3>
                <button
                  type="button"
                  class="faq-btn"
                  [attr.aria-expanded]="abierta() === i"
                  [attr.aria-controls]="'resp-' + i"
                  [id]="'preg-' + i"
                  (click)="toggleFaq(i)"
                >
                  <span>{{ q.p }}</span>
                  <span class="chev" aria-hidden="true">{{ abierta() === i ? '−' : '+' }}</span>
                </button>
              </h3>
              @if (abierta() === i) {
                <div class="faq-resp" [id]="'resp-' + i" role="region" [attr.aria-labelledby]="'preg-' + i">
                  <p>{{ q.r }}</p>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </section>

    <section class="cierre" aria-labelledby="titulo-cierre">
      <div class="cierre-media" aria-hidden="true">
        <img src="/seccion-cierre.jpg" alt="" width="1280" height="720" loading="lazy" decoding="async" />
      </div>
      <div class="wrap cierre-copy">
        <div class="tarjeta cierre-tarjeta">
          <header class="tarjeta-cab">
            <div>
              <p class="kicker">Prueba gratis</p>
              <h2 id="titulo-cierre">Abra mañana sabiendo qué hay y cómo cerró ayer</h2>
            </div>
            <span class="badge">Sin tarjeta</span>
          </header>
          <div class="cierre-body">
            <p>
              Registre su carnicería en Colombia, cree la primera sucursal y deje inventario, merma y neto en un solo
              lugar. Sin compromiso.
            </p>
            <div class="cta">
              <a routerLink="/registro" class="btn">Empezar prueba gratis</a>
              <a routerLink="/ingresar" class="btn-sec">Ya tengo cuenta</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        --tinta: #1a0c09;
        --vino: #8b1e18;
        --papel: #f7f1e8;
        --linea: #d9cbbd;
        --muted: #5c4a3e;
        --sup: #fffaf4;
      }

      .sec {
        padding: clamp(3rem, 7vw, 5rem) clamp(1rem, 3vw, 2rem);
        color: var(--tinta);
        scroll-margin-top: 5.5rem;
      }

      .sec.tono {
        background: #f3ebe1;
        border-top: 1px solid var(--linea);
        border-bottom: 1px solid var(--linea);
      }

      .wrap {
        width: min(1180px, 100%);
        margin: 0 auto;
      }

      .bloque {
        display: grid;
        grid-template-columns: 0.95fr 1.05fr;
        gap: clamp(1.25rem, 3vw, 2.25rem);
        align-items: start;
      }

      .bloque.invertido .foto {
        order: 2;
      }

      .bloque.invertido .texto {
        order: 1;
      }

      .foto {
        margin: 0;
      }

      .foto img {
        display: block;
        width: 100%;
        height: auto;
        aspect-ratio: 16 / 10;
        object-fit: cover;
        border: 1px solid var(--linea);
      }

      .pie-foto {
        margin-top: 0.75rem;
        display: block;
      }

      .pie-foto > p {
        margin: 0;
        padding: 0.85rem 1rem;
        color: var(--muted);
        font-size: 0.95rem;
        line-height: 1.45;
      }

      .pie-foto .tarjeta-cab h3 {
        font-size: 1rem;
      }

      h2 {
        margin: 0 0 0.7rem;
        font-family: 'Fraunces', serif;
        font-weight: 500;
        letter-spacing: -0.03em;
        font-size: clamp(1.7rem, 3.4vw, 2.35rem);
        max-width: 18ch;
        line-height: 1.15;
      }

      .texto > p,
      .cab p {
        margin: 0 0 1.15rem;
        color: var(--muted);
        line-height: 1.55;
        max-width: 48ch;
      }

      .tarjeta {
        border: 1px solid var(--linea);
        background: var(--sup);
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.06);
      }

      .tarjeta.destaca {
        border-color: color-mix(in srgb, var(--vino) 40%, var(--linea));
        box-shadow:
          inset 3px 0 0 var(--vino),
          0 12px 30px rgba(26, 12, 9, 0.08);
      }

      .tarjeta-cab {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        align-items: flex-start;
        padding: 0.85rem 1rem;
        border-bottom: 1px solid var(--linea);
        background: linear-gradient(180deg, #fffaf4, #f7f1e8);
      }

      .tarjeta-cab.compacta {
        align-items: center;
        padding: 0.7rem 0.85rem;
      }

      .kicker {
        margin: 0 0 0.15rem;
        font-size: 0.7rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--vino);
      }

      .tarjeta-cab h3,
      .faq-item h3 {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-weight: 500;
        font-size: 1.1rem;
      }

      .badge {
        display: inline-flex;
        align-items: center;
        min-height: 1.65rem;
        padding: 0 0.5rem;
        border: 1px solid color-mix(in srgb, var(--vino) 35%, var(--linea));
        background: color-mix(in srgb, var(--vino) 8%, #fffaf4);
        color: var(--vino);
        font-size: 0.72rem;
        white-space: nowrap;
      }

      .badge.neutro {
        border-color: var(--linea);
        background: #f7f1e8;
        color: var(--muted);
      }

      .comparar,
      .dueno-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.85rem;
      }

      .filas {
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .filas li {
        padding: 0.75rem 1rem;
        border-top: 1px solid #e6d9cb;
        color: var(--muted);
        line-height: 1.45;
      }

      .filas li:first-child {
        border-top: 0;
      }

      .jornada {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.7rem;
      }

      .paso p {
        margin: 0;
        padding: 0.8rem 0.85rem;
        color: var(--muted);
        line-height: 1.45;
        font-size: 0.95rem;
      }

      .hora {
        font-family: 'Fraunces', serif;
        color: var(--vino);
        font-size: 0.95rem;
        min-width: 3.2rem;
      }

      .flujo-cuerpo {
        display: grid;
        gap: 0;
      }

      .flujo-nav {
        display: flex;
        flex-wrap: wrap;
        gap: 0;
        border-bottom: 1px solid var(--linea);
        background: #f7f1e8;
      }

      .tab {
        text-align: left;
        border: 0;
        border-right: 1px solid var(--linea);
        background: transparent;
        color: var(--tinta);
        font: inherit;
        padding: 0.8rem 1rem;
        min-height: 2.85rem;
        cursor: pointer;
      }

      .tab.on {
        background: var(--sup);
        box-shadow: inset 0 -3px 0 var(--vino);
        color: var(--vino);
        font-weight: 600;
      }

      .flujo-panel {
        padding: 1rem;
      }

      .flujo-panel h3 {
        margin: 0 0 0.55rem;
        font-family: 'Fraunces', serif;
        font-weight: 500;
        font-size: 1.15rem;
      }

      .flujo-panel p {
        color: var(--muted);
        line-height: 1.5;
      }

      .ejemplo {
        padding: 0.75rem 0.85rem;
        background: #f7f1e8;
        border: 1px solid var(--linea);
        border-left: 3px solid var(--vino);
      }

      .btn,
      .btn-sec {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 2.75rem;
        padding: 0.65rem 1.05rem;
        border-radius: 0;
        text-decoration: none;
        font-weight: 600;
      }

      .btn {
        border: 0;
        background: var(--vino);
        color: #f7f1e8;
      }

      .btn-sec {
        border: 1px solid var(--linea);
        background: var(--sup);
        color: var(--tinta);
      }

      .tab:focus-visible,
      .flujo-panel:focus-visible,
      .btn:focus-visible,
      .btn-sec:focus-visible,
      .faq-btn:focus-visible {
        outline: 2px solid var(--vino);
        outline-offset: 2px;
      }

      .impresion-lista {
        list-style: none;
        margin: 0;
        padding: 0;
      }

      .impresion-lista li {
        display: grid;
        gap: 0.2rem;
        padding: 0.9rem 1rem;
        border-top: 1px solid #e6d9cb;
      }

      .impresion-lista li:first-child {
        border-top: 0;
      }

      .impresion-lista span {
        color: var(--muted);
        line-height: 1.45;
      }

      .faq-wrap .cab {
        margin-bottom: 1rem;
      }

      .faq-item {
        border-top: 1px solid #e6d9cb;
      }

      .faq-btn {
        width: 100%;
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: center;
        text-align: left;
        border: 0;
        background: transparent;
        color: var(--tinta);
        font-family: 'Fraunces', serif;
        font-size: 1.05rem;
        padding: 0.95rem 1rem;
        cursor: pointer;
        min-height: 3rem;
      }

      .chev {
        font-family: 'Source Sans 3', sans-serif;
        font-size: 1.25rem;
        color: var(--vino);
        line-height: 1;
      }

      .faq-resp p {
        margin: 0;
        padding: 0 1rem 1rem;
        color: var(--muted);
        line-height: 1.5;
        max-width: 52ch;
      }

      .cierre {
        position: relative;
        overflow: hidden;
        padding: clamp(3.5rem, 8vw, 5.5rem) clamp(1rem, 3vw, 2rem);
        border-top: 1px solid var(--linea);
        color: var(--tinta);
      }

      .cierre-media {
        position: absolute;
        inset: 0;
      }

      .cierre-media img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .cierre-media::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(
          105deg,
          rgba(247, 241, 232, 0.96) 0%,
          rgba(247, 241, 232, 0.88) 42%,
          rgba(247, 241, 232, 0.55) 100%
        );
      }

      .cierre-copy {
        position: relative;
        z-index: 1;
      }

      .cierre-tarjeta {
        max-width: 40rem;
      }

      .cierre-tarjeta h2 {
        max-width: 16ch;
        font-size: clamp(1.7rem, 3.4vw, 2.3rem);
      }

      .cierre-body {
        padding: 1rem;
      }

      .cierre-body p {
        margin: 0 0 1.1rem;
        color: var(--muted);
        max-width: 42ch;
        line-height: 1.5;
      }

      .cta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.7rem;
        align-items: center;
      }

      @media (max-width: 900px) {
        .bloque,
        .bloque.invertido,
        .comparar,
        .dueno-grid {
          grid-template-columns: 1fr;
        }

        .bloque.invertido .foto,
        .bloque.invertido .texto {
          order: initial;
        }
      }
    `,
  ],
})
export class ContenidoLandingComponent {
  readonly flujo = signal(0);
  readonly abierta = signal(0);

  readonly pasos = [
    {
      id: 'madrugada',
      hora: '05:30',
      titulo: 'Madrugada',
      texto:
        'Entra la mercancía a la sucursal destino. Queda cantidad y costo. El dueño ve el promedio; el cajero solo lo necesario para vender.',
    },
    {
      id: 'manana',
      hora: '07:00',
      titulo: 'Mañana',
      texto:
        'Se prepara molida, relajada u otra. Si entraron 5 kg y salieron 4,7 kg, la merma queda registrada y el sistema sugiere precio del kilo producido.',
    },
    {
      id: 'dia',
      hora: '10:00',
      titulo: 'Día',
      texto:
        'Ventas por peso o unidad, con precio editable en el momento. Si hubo error, se anula con motivo y la carne vuelve al inventario.',
    },
    {
      id: 'cierre',
      hora: '19:00',
      titulo: 'Cierre',
      texto:
        'Lista del día, recibos con consecutivo y el resultado: lo vendido menos el costo de lo vendido menos los gastos del local.',
    },
  ];

  readonly flujos = [
    {
      id: 'inv',
      nombre: 'Inventario',
      titulo: 'Ingresar carne al local correcto',
      texto:
        'El dueño elige la sucursal destino, el producto, la cantidad y el costo de compra. Sube el stock solo ahí y se recalcula el costo promedio.',
      ejemplo: 'Llegan 40 kg de lomo a $28.000/kg a la sucursal Centro. Norte no se toca.',
    },
    {
      id: 'prep',
      nombre: 'Preparación',
      titulo: 'Transformar cortes y registrar merma',
      texto:
        'Se consumen uno o varios cortes y se produce un preparado. Si el producto no existe, se crea con su precio de venta. El sugerido es solo el costo de la carne.',
      ejemplo: '5 kg de recorte a costo 100.000 salen 4,7 kg de molida: sugerido ≈ $21.277/kg.',
    },
    {
      id: 'venta',
      nombre: 'Venta y cierre',
      titulo: 'Cobrar, imprimir y ver el neto',
      texto:
        'Se arma la venta por kilo o unidad, se puede cambiar el precio de esa línea y se imprime el recibo. Al final del día, el dueño ve ventas, costo y gastos.',
      ejemplo: 'Venta de 1,2 kg de molida a $26.000/kg. Ticket 80 mm en la impresora del mostrador.',
    },
  ];

  readonly preguntas = [
    {
      p: '¿Sirve para carnicerías en Colombia?',
      r: 'Sí. Está pensado para el ritmo del local colombiano: inventario por sucursal, precios en pesos, merma al preparar e impresión en la térmica Windows del mostrador. El recibo es de control interno; la factura electrónica DIAN queda fuera de esta versión.',
    },
    {
      p: '¿La prueba es gratis?',
      r: 'Sí. Puede empezar la prueba gratis sin tarjeta, registrar la carnicería y crear la primera sucursal para ordenar inventario, merma y neto del día.',
    },
    {
      p: '¿Sirve si tengo más de una sucursal?',
      r: 'Sí. El catálogo y los clientes son de la carnicería; el inventario, las ventas y los gastos van por sucursal. Al ingresar mercancía elige a qué local entra.',
    },
    {
      p: '¿El cajero ve mis costos?',
      r: 'No. El costo promedio, el precio sugerido de preparación y el resultado del negocio quedan para el dueño.',
    },
    {
      p: '¿Imprime en la térmica del mostrador?',
      r: 'Sí, desde el computador donde está conectada. Puede usar 80 mm, 58 mm o carta, según la impresora.',
    },
  ];

  toggleFaq(i: number) {
    this.abierta.set(this.abierta() === i ? -1 : i);
  }

  onTabKey(event: KeyboardEvent) {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const total = this.flujos.length;
    let next = this.flujo();
    if (event.key === 'ArrowRight') next = (next + 1) % total;
    if (event.key === 'ArrowLeft') next = (next - 1 + total) % total;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = total - 1;
    this.flujo.set(next);
    setTimeout(() => {
      document.getElementById(`tab-${this.flujos[next].id}`)?.focus();
    });
  }
}
