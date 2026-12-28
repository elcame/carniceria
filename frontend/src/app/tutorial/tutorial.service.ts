import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../nucleo/auth.service';
import { TUTORIAL_PASOS } from './tutorial-pasos';
import { TutorialEstado, TutorialPaso } from './tutorial.types';

@Injectable({ providedIn: 'root' })
export class TutorialService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly activo = signal(false);
  private readonly indice = signal(0);
  private readonly pasosFiltrados = signal<TutorialPaso[]>([]);
  private readonly accionOk = signal(false);

  readonly abierto = this.activo.asReadonly();
  readonly pasoActual = computed(() => this.pasosFiltrados()[this.indice()] ?? null);
  readonly total = computed(() => this.pasosFiltrados().length);
  readonly numero = computed(() => this.indice() + 1);
  readonly accionCompletada = this.accionOk.asReadonly();

  readonly puedeAvanzar = computed(() => {
    const paso = this.pasoActual();
    if (!paso?.accion) return true;
    return this.accionOk();
  });

  private clave() {
    const id = this.auth.sesion()?.usuarioId ?? 'anon';
    return `dianeto.tutorial.v1.${id}`;
  }

  yaCompletado(): boolean {
    try {
      const raw = localStorage.getItem(this.clave());
      if (!raw) return false;
      const data = JSON.parse(raw) as TutorialEstado;
      return !!data.completedAt;
    } catch {
      return false;
    }
  }

  start(forzar = false) {
    if (!forzar && this.yaCompletado()) return;
    const rol = this.auth.sesion()?.rol ?? 'cajero';
    const pasos = TUTORIAL_PASOS.filter((p) => p.rol === 'ambos' || p.rol === rol);
    this.pasosFiltrados.set(pasos);
    this.indice.set(0);
    this.accionOk.set(false);
    this.activo.set(true);
    void this.irAlPaso(pasos[0]);
  }

  registrarAccion(accion: string) {
    if (!this.activo()) return;
    const paso = this.pasoActual();
    if (paso?.accion === accion) {
      this.accionOk.set(true);
    }
  }

  siguiente() {
    if (!this.puedeAvanzar()) return;
    const next = this.indice() + 1;
    if (next >= this.pasosFiltrados().length) {
      this.completar();
      return;
    }
    this.indice.set(next);
    this.accionOk.set(false);
    void this.irAlPaso(this.pasosFiltrados()[next]);
  }

  anterior() {
    const prev = this.indice() - 1;
    if (prev < 0) return;
    this.indice.set(prev);
    this.accionOk.set(false);
    void this.irAlPaso(this.pasosFiltrados()[prev]);
  }

  saltarPaso() {
    const next = this.indice() + 1;
    if (next >= this.pasosFiltrados().length) {
      this.completar();
      return;
    }
    this.indice.set(next);
    this.accionOk.set(false);
    void this.irAlPaso(this.pasosFiltrados()[next]);
  }

  saltar() {
    this.completar();
  }

  private completar() {
    localStorage.setItem(
      this.clave(),
      JSON.stringify({ completedAt: new Date().toISOString() } satisfies TutorialEstado)
    );
    this.activo.set(false);
    this.accionOk.set(false);
  }

  private async irAlPaso(paso?: TutorialPaso) {
    if (!paso) return;
    if (paso.ruta) {
      await this.router.navigateByUrl(paso.ruta);
      await esperar(120);
    }
  }
}

function esperar(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
