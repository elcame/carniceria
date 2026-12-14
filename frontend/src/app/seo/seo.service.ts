import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { environment } from '../../environments/environment';

export type SeoPage = {
  title: string;
  description: string;
  path?: string;
  imagePath?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  apply(page: SeoPage) {
    const url = this.absolute(page.path ?? '/');
    const image = this.absolute(page.imagePath ?? '/hero-madrugada.jpg');

    this.title.setTitle(page.title);
    this.upsertName('description', page.description);
    this.upsertName('robots', 'index, follow, max-image-preview:large, max-snippet:-1');
    this.upsertName('author', environment.siteName);
    this.upsertName('geo.region', 'CO');
    this.upsertName('geo.placename', 'Colombia');

    this.upsertProperty('og:type', 'website');
    this.upsertProperty('og:locale', 'es_CO');
    this.upsertProperty('og:site_name', environment.siteName);
    this.upsertProperty('og:title', page.title);
    this.upsertProperty('og:description', page.description);
    this.upsertProperty('og:url', url);
    this.upsertProperty('og:image', image);

    this.upsertName('twitter:card', 'summary_large_image');
    this.upsertName('twitter:title', page.title);
    this.upsertName('twitter:description', page.description);
    this.upsertName('twitter:image', image);

    this.setCanonical(url);
    if (page.jsonLd) {
      this.setJsonLd(page.jsonLd);
    }
  }

  private absolute(path: string) {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const base = environment.siteUrl.replace(/\/$/, '');
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${base}${clean}`;
  }

  private upsertName(name: string, content: string) {
    if (this.meta.getTag(`name="${name}"`)) {
      this.meta.updateTag({ name, content });
      return;
    }
    this.meta.addTag({ name, content });
  }

  private upsertProperty(property: string, content: string) {
    if (this.meta.getTag(`property="${property}"`)) {
      this.meta.updateTag({ property, content });
      return;
    }
    this.meta.addTag({ property, content });
  }

  private setCanonical(href: string) {
    let link = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private setJsonLd(data: Record<string, unknown> | Record<string, unknown>[]) {
    const id = 'dianeto-jsonld';
    let script = this.document.getElementById(id) as HTMLScriptElement | null;
    if (!script) {
      script = this.document.createElement('script');
      script.type = 'application/ld+json';
      script.id = id;
      this.document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(data);
  }
}
