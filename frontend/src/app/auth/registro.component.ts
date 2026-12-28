import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LogoMonogramaComponent } from '../marca/logo-monograma.component';
import { AuthService } from '../nucleo/auth.service';
import { BotonGoogleComponent } from './google/boton-google.component';
import { GoogleAuthService, esPendiente } from './google/google-auth.service';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [FormsModule, RouterLink, LogoMonogramaComponent, BotonGoogleComponent],
  template: `
    <section class="alta">
      <aside class="lado">
        <a routerLink="/" class="marca">
          <app-logo-monograma [size]="44" color="#F7F1E8" accent="#E8A39A" />
          <span>DíaNeto</span>
        </a>
        <div>
          <p class="kicker">Prueba gratis</p>
          <p class="frase">Abra la carnicería y complete NIT, teléfono y dirección cuando quiera.</p>
        </div>
      </aside>

      <div class="hoja">
        @if (pideNegocio()) {
          <form class="forma" (ngSubmit)="crearConGoogle()">
            <h1>Su carnicería</h1>
            <p class="ayuda">Google ya confirmó {{ correoGoogle() }}. El resto se completa dentro de la app.</p>
            <div class="campo">
              <label for="negocio-google">Nombre del negocio</label>
              <input id="negocio-google" name="negocioGoogle" [(ngModel)]="carniceriaNombre" required />
            </div>
            @if (error()) {
              <p class="aviso" role="alert">{{ error() }}</p>
            }
            <button class="crear" type="submit" [disabled]="enviando()">
              {{ enviando() ? 'Creando…' : 'Crear y entrar' }}
            </button>
          </form>
        } @else {
          <form class="forma" (ngSubmit)="enviar()">
            <h1>Crear cuenta</h1>
            <p class="ayuda">Con el nombre del negocio alcanza para empezar. La primera sucursal queda como Principal.</p>

            <app-boton-google texto="Crear con Google" [ocupado]="googleando()" (pulsar)="conGoogle()" />
            <p class="separador"><span>o con correo</span></p>

            <div class="campo">
              <label for="nombre">Su nombre</label>
              <input id="nombre" name="nombre" autocomplete="name" [(ngModel)]="nombre" required />
            </div>
            <div class="campo">
              <label for="negocio">Nombre del negocio</label>
              <input id="negocio" name="carniceriaNombre" [(ngModel)]="carniceriaNombre" required />
            </div>
            <div class="campo">
              <label for="correo">Correo</label>
              <input id="correo" type="email" name="email" autocomplete="username" [(ngModel)]="email" required />
            </div>
            <div class="campo">
              <label for="clave">Contraseña</label>
              <input
                id="clave"
                type="password"
                name="password"
                autocomplete="new-password"
                [(ngModel)]="password"
                required
                minlength="6"
              />
            </div>

            @if (error()) {
              <p class="aviso" role="alert">{{ error() }}</p>
            }

            <button class="crear" type="submit" [disabled]="enviando()">
              {{ enviando() ? 'Creando…' : 'Crear cuenta' }}
            </button>

            <p class="pie">
              <a routerLink="/ingresar">Ya tengo cuenta</a>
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
      .alta {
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
        background:
          linear-gradient(180deg, rgba(139, 30, 24, 0.28), transparent 42%),
          #1a0c09;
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
      .kicker {
        margin: 0 0 0.7rem;
        color: #e8a39a;
        font-weight: 700;
      }
      .frase {
        margin: 0;
        max-width: 18ch;
        font-family: 'Fraunces', serif;
        font-size: 1.45rem;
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
        width: min(100%, 26rem);
      }
      h1 {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: clamp(2.4rem, 4vw, 3.15rem);
        font-weight: 500;
        letter-spacing: -0.03em;
        line-height: 1;
      }
      .ayuda {
        margin: 0.7rem 0 1.5rem;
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
        margin-bottom: 0.95rem;
      }
      label {
        font-weight: 600;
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
      }
      .crear {
        width: 100%;
        min-height: 3rem;
        border: 0;
        border-radius: 6px;
        background: #8b1e18;
        color: #fff7f0;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .crear:disabled {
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
        .alta {
          grid-template-columns: 1fr;
        }
        .lado {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          padding: 1rem 1.15rem;
        }
        .frase,
        .kicker {
          display: none;
        }
        .hoja {
          align-content: start;
          padding-top: 1.75rem;
        }
      }
    `,
  ],
})
export class RegistroComponent {
  private readonly auth = inject(AuthService);
  private readonly google = inject(GoogleAuthService);
  private readonly router = inject(Router);
  nombre = '';
  email = '';
  password = '';
  carniceriaNombre = '';
  error = signal('');
  enviando = signal(false);
  googleando = signal(false);
  pideNegocio = signal(false);
  correoGoogle = signal('');

  enviar() {
    if (this.enviando()) return;
    this.error.set('');
    this.enviando.set(true);
    this.auth
      .registro({
        nombre: this.nombre,
        email: this.email,
        password: this.password,
        carniceriaNombre: this.carniceriaNombre,
        sucursalNombre: 'Principal',
      })
      .subscribe({
        next: () => void this.router.navigateByUrl('/panel'),
        error: (e) => {
          this.enviando.set(false);
          this.error.set(e.error?.error ?? 'No se pudo registrar');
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
        const codigo = `${(e as { code?: string; message?: string }).code ?? ''} ${(e as { message?: string }).message ?? ''}`;
        this.error.set(
          codigo.includes('popup-closed-by-user') || codigo.includes('cancelled-popup-request')
            ? 'Se cerró la ventana de Google'
            : codigo.includes('popup-blocked')
              ? 'El navegador bloqueó la ventana de Google. Permita ventanas emergentes e intente de nuevo'
              : (e.error?.error ?? 'No se pudo crear la cuenta con Google'),
        );
      },
    });
  }

  crearConGoogle() {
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
        this.error.set(e.error?.error ?? 'No se pudo crear la cuenta');
      },
    });
  }
}
