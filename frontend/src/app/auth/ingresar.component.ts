import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LogoMonogramaComponent } from '../marca/logo-monograma.component';
import { AuthService } from '../nucleo/auth.service';
import { BotonGoogleComponent } from './google/boton-google.component';
import { GoogleAuthService, esPendiente } from './google/google-auth.service';

@Component({
  selector: 'app-ingresar',
  standalone: true,
  imports: [FormsModule, RouterLink, LogoMonogramaComponent, BotonGoogleComponent],
  template: `
    <section class="ingreso">
      <aside class="lado">
        <a routerLink="/" class="marca">
          <app-logo-monograma [size]="44" color="#F7F1E8" accent="#E8A39A" />
          <span>DíaNeto</span>
        </a>
        <p class="frase">Inventario, merma y el neto del día.</p>
      </aside>

      <div class="hoja">
        @if (pideNegocio()) {
          <form class="forma" (ngSubmit)="crearNegocio()">
            <h1>Su carnicería</h1>
            <p class="ayuda">Google ya confirmó {{ correoGoogle() }}. Solo falta el nombre del negocio.</p>
            <div class="campo">
              <label for="negocio">Nombre del negocio</label>
              <input id="negocio" name="negocio" [(ngModel)]="carniceriaNombre" required />
            </div>
            @if (error()) {
              <p class="aviso" role="alert">{{ error() }}</p>
            }
            <button class="entrar" type="submit" [disabled]="enviando()">
              {{ enviando() ? 'Creando…' : 'Entrar al panel' }}
            </button>
          </form>
        } @else {
          <form class="forma" (ngSubmit)="enviar()">
            <h1>Ingresar</h1>
            <p class="ayuda">El dueño puede entrar con Google. El cajero usa el correo y la contraseña que le dio el dueño.</p>

            <app-boton-google [ocupado]="googleando()" (pulsar)="conGoogle()" />
            <p class="separador"><span>o con correo</span></p>

            <div class="campo">
              <label for="correo">Correo</label>
              <input
                id="correo"
                type="email"
                name="email"
                autocomplete="username"
                [(ngModel)]="email"
                required
              />
            </div>

            <div class="campo">
              <div class="etiqueta">
                <label for="clave">Contraseña</label>
                <button type="button" class="ver" (click)="verClave.set(!verClave())">
                  {{ verClave() ? 'Ocultar' : 'Ver' }}
                </button>
              </div>
              <input
                id="clave"
                [type]="verClave() ? 'text' : 'password'"
                name="password"
                autocomplete="current-password"
                [(ngModel)]="password"
                required
              />
            </div>

            @if (error()) {
              <p class="aviso" role="alert">{{ error() }}</p>
            }

            <button class="entrar" type="submit" [disabled]="enviando()">
              {{ enviando() ? 'Entrando…' : 'Entrar' }}
            </button>

            <p class="pie">
              <a routerLink="/registro">Crear cuenta de carnicería</a>
            </p>
          </form>
        }
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100dvh;
      }

      .ingreso {
        min-height: 100dvh;
        display: grid;
        grid-template-columns: minmax(220px, 34%) 1fr;
        background: #f7f1e8;
      }

      .lado {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 2rem;
        padding: 2rem 1.75rem;
        background: #1a0c09;
        color: #f7f1e8;
      }

      .marca {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        color: #f7f1e8;
        text-decoration: none;
        width: fit-content;
      }

      .marca span {
        font-family: 'Fraunces', serif;
        font-size: 2rem;
        font-weight: 700;
        letter-spacing: -0.04em;
        line-height: 1;
      }

      .frase {
        margin: 0;
        max-width: 16ch;
        font-family: 'Fraunces', serif;
        font-size: 1.35rem;
        font-weight: 500;
        line-height: 1.25;
        color: #f0e2d4;
      }

      .hoja {
        display: grid;
        align-content: center;
        justify-items: start;
        padding: clamp(1.75rem, 7vh, 4.5rem) clamp(1.25rem, 6vw, 5rem);
      }

      .forma {
        width: min(100%, 24rem);
      }

      h1 {
        margin: 0;
        font-size: clamp(2.4rem, 4vw, 3.15rem);
        font-weight: 500;
        letter-spacing: -0.03em;
        line-height: 1;
      }

      .ayuda {
        margin: 0.7rem 0 1.6rem;
        color: #6b5648;
        line-height: 1.4;
      }

      .separador {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 0.75rem;
        margin: 1.1rem 0;
        color: #6b5648;
        font-size: 0.92rem;
      }

      .separador::before,
      .separador::after {
        content: '';
        height: 1px;
        background: #d9cbbd;
      }

      .campo {
        display: grid;
        gap: 0.4rem;
        margin-bottom: 1rem;
      }

      .etiqueta {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.75rem;
      }

      label {
        font-weight: 600;
        color: #1a0c09;
      }

      .ver {
        border: 0;
        background: none;
        padding: 0;
        color: #8b1e18;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }

      input {
        min-height: 2.85rem;
        padding: 0.65rem 0.8rem;
        border: 1px solid #cbbbaa;
        border-radius: 6px;
        background: #fffaf4;
        color: #1a0c09;
        font: inherit;
      }

      input:focus {
        outline: 2px solid #8b1e18;
        outline-offset: 1px;
        border-color: #8b1e18;
      }

      .aviso {
        margin: 0 0 0.9rem;
        padding: 0.65rem 0.75rem;
        border-radius: 6px;
        background: #f8e8e4;
        color: #8b1e18;
        line-height: 1.35;
      }

      .entrar {
        width: 100%;
        min-height: 3rem;
        margin-top: 0.35rem;
        border: 0;
        border-radius: 6px;
        background: #8b1e18;
        color: #fff7f0;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }

      .entrar:disabled {
        opacity: 0.7;
        cursor: wait;
      }

      .pie {
        margin: 1.15rem 0 0;
      }

      .pie a {
        color: #8b1e18;
        font-weight: 600;
      }

      @media (max-width: 760px) {
        .ingreso {
          grid-template-columns: 1fr;
          grid-template-rows: auto 1fr;
        }

        .lado {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 1rem 1.15rem;
        }

        .marca span {
          font-size: 1.55rem;
        }

        .frase {
          max-width: 14ch;
          font-size: 0.95rem;
          text-align: right;
        }

        .hoja {
          align-content: start;
          padding-top: 1.75rem;
        }
      }

      @media (max-width: 420px) {
        .frase {
          display: none;
        }
      }
    `,
  ],
})
export class IngresarComponent {
  private readonly auth = inject(AuthService);
  private readonly google = inject(GoogleAuthService);
  private readonly router = inject(Router);
  email = '';
  password = '';
  carniceriaNombre = '';
  error = signal('');
  enviando = signal(false);
  googleando = signal(false);
  verClave = signal(false);
  pideNegocio = signal(false);
  correoGoogle = signal('');

  enviar() {
    if (this.enviando()) return;
    this.error.set('');
    this.enviando.set(true);
    this.auth.login(this.email, this.password).subscribe({
      next: () => void this.router.navigateByUrl('/panel'),
      error: (e) => {
        this.enviando.set(false);
        this.error.set(this.mensaje(e, 'No se pudo ingresar'));
      },
    });
  }

  conGoogle() {
    if (this.googleando()) return;
    this.error.set('');
    this.googleando.set(true);
    this.google.entrar().subscribe({
      next: (r) => {
        this.googleando.set(false);
        if (esPendiente(r)) {
          this.correoGoogle.set(r.email);
          this.pideNegocio.set(true);
          return;
        }
        void this.google.cerrarFirebase();
        void this.router.navigateByUrl('/panel');
      },
      error: (e) => {
        this.googleando.set(false);
        this.error.set(this.mensaje(e, 'No se pudo entrar con Google'));
      },
    });
  }

  crearNegocio() {
    if (this.enviando()) return;
    this.error.set('');
    this.enviando.set(true);
    this.google.crearNegocio(this.carniceriaNombre).subscribe({
      next: () => {
        void this.google.cerrarFirebase();
        void this.router.navigateByUrl('/panel');
      },
      error: (e) => {
        this.enviando.set(false);
        this.error.set(this.mensaje(e, 'No se pudo crear la cuenta'));
      },
    });
  }

  private mensaje(e: { error?: { error?: string }; code?: string; message?: string }, respaldo: string) {
    const codigo = `${e?.code ?? ''} ${e?.message ?? ''}`;
    if (codigo.includes('popup-closed-by-user') || codigo.includes('cancelled-popup-request')) {
      return 'Se cerró la ventana de Google';
    }
    if (codigo.includes('popup-blocked')) {
      return 'El navegador bloqueó la ventana de Google. Permita ventanas emergentes e intente de nuevo';
    }
    const crudo = e.error?.error;
    const texto = typeof crudo === 'string' && crudo ? crudo : respaldo;
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
