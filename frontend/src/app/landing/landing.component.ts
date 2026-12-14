import { Component, OnInit, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { SeoService } from '../seo/seo.service';
import { BarraLandingComponent } from './barra/barra-landing.component';
import { HeroLandingComponent } from './secciones/hero-landing.component';
import { ContenidoLandingComponent } from './secciones/contenido-landing.component';
import { PieLandingComponent } from './pie/pie-landing.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [BarraLandingComponent, HeroLandingComponent, ContenidoLandingComponent, PieLandingComponent],
  template: `
    <a class="skip" href="#contenido-principal">Saltar al contenido</a>
    <div class="landing">
      <app-barra-landing />
      <main id="contenido-principal" tabindex="-1">
        <app-hero-landing />
        <app-contenido-landing />
      </main>
      <app-pie-landing />
    </div>
  `,
  styles: [
    `
      .skip {
        position: absolute;
        left: 1rem;
        top: -100px;
        z-index: 100;
        background: #1a0c09;
        color: #f7f1e8;
        padding: 0.75rem 1rem;
        text-decoration: none;
        min-height: 2.75rem;
      }

      .skip:focus {
        top: 1rem;
        outline: 2px solid #f7f1e8;
        outline-offset: 2px;
      }

      .landing {
        min-height: 100vh;
        background:
          radial-gradient(circle at 100% 0%, rgba(139, 30, 24, 0.06), transparent 28%),
          #f7f1e8;
        color: #1a0c09;
      }

      main:focus {
        outline: none;
      }
    `,
  ],
})
export class LandingComponent implements OnInit {
  private readonly seo = inject(SeoService);

  ngOnInit() {
    this.seo.apply({
      title: 'DíaNeto | Software para carnicerías en Colombia',
      description:
        'Software para carnicerías en Colombia: inventario por sucursal, merma, ventas en pesos y neto del día. Prueba gratis sin tarjeta.',
      path: '/',
      imagePath: '/hero-madrugada.jpg',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'DíaNeto',
          url: environment.siteUrl,
          areaServed: {
            '@type': 'Country',
            name: 'Colombia',
          },
          description:
            'Software de inventario, merma y neto del día para carnicerías en Colombia.',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'DíaNeto',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, Windows',
          inLanguage: 'es-CO',
          areaServed: 'CO',
          description:
            'Control de inventario por sucursal, preparación con merma, ventas e impresión de recibos para carnicerías colombianas.',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'COP',
            description: 'Prueba gratis',
            url: `${environment.siteUrl.replace(/\/$/, '')}/registro`,
          },
        },
      ],
    });
  }
}
