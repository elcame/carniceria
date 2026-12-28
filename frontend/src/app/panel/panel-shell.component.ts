import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../nucleo/auth.service';
import { PermisosService } from '../nucleo/permisos.service';
import { ApiService } from '../nucleo/api.service';
import { LogoMonogramaComponent } from '../marca/logo-monograma.component';
import { TutorialHostComponent } from '../tutorial/tutorial-host.component';
import { TutorialService } from '../tutorial/tutorial.service';

interface Sucursal {
  id: string;
  nombre: string;
  activa: boolean;
}

@Component({
  selector: 'app-panel-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    LogoMonogramaComponent,
    TutorialHostComponent,
  ],
  template: `
    <div class="shell">
      <aside>
        <div class="marca-row">
          <app-logo-monograma [size]="36" color="#F7F1E8" accent="#C45C52" />
          <p class="marca">DíaNeto</p>
        </div>
        <div class="usuario">
          <p class="usuario__nombre">{{ auth.sesion()?.nombre }}</p>
          <p class="usuario__rol">{{ etiquetaRol(auth.sesion()?.rol) }}</p>
        </div>
        <label class="sucursal" data-tour="shell-sucursal">
          <span class="sucursal-label">Sucursal activa</span>
          <span class="sucursal-campo">
            <select [ngModel]="sucursalId()" (ngModelChange)="cambiar($event)" aria-label="Sucursal activa">
              @for (s of sucursales(); track s.id) {
                <option [value]="s.id">{{ s.nombre }}</option>
              }
            </select>
          </span>
        </label>
        <nav [attr.data-acceso]="permisos.listo()">
          @if (permisos.entrar('sucursales')) {
            <a routerLink="/panel/sucursales" routerLinkActive="activo" data-tour="nav-sucursales">Sucursales</a>
          }
          @if (permisos.entrar('nomina')) {
            <a routerLink="/panel/nomina" routerLinkActive="activo" data-tour="nav-nomina">Nómina</a>
            <a routerLink="/panel/acceso" routerLinkActive="activo">Acceso</a>
          }
          @if (permisos.entrar('proveedores')) {
            <a routerLink="/panel/proveedores" routerLinkActive="activo" data-tour="nav-proveedores">Proveedores</a>
          }
          @if (permisos.entrar('ventas')) {
            <a routerLink="/panel/ventas" routerLinkActive="activo" data-tour="nav-ventas">Ventas</a>
          }
          @if (permisos.entrar('inventario')) {
            <a routerLink="/panel/inventario" routerLinkActive="activo" data-tour="nav-inventario">Inventario</a>
          }
          @if (permisos.entrar('preparacion')) {
            <a routerLink="/panel/preparacion" routerLinkActive="activo" data-tour="nav-preparacion">Preparación</a>
          }
          @if (permisos.entrar('clientes')) {
            <a routerLink="/panel/clientes" routerLinkActive="activo" data-tour="nav-clientes">Clientes</a>
          }
          @if (permisos.entrar('resultado')) {
            <a routerLink="/panel/resultado" routerLinkActive="activo" data-tour="nav-resultado">Resultado</a>
          }
          @if (permisos.entrar('auditoria')) {
            <a routerLink="/panel/auditoria" routerLinkActive="activo" data-tour="nav-auditoria">Auditoría</a>
          }
          @if (auth.esDueno()) {
            <a routerLink="/panel/negocio" routerLinkActive="activo">Negocio</a>
            <a routerLink="/panel/metodos-pago" routerLinkActive="activo">Métodos de pago</a>
          }
        </nav>
        <div class="aside-acciones">
          <button class="btn ayuda" type="button" data-tour="btn-ayuda" (click)="repetirTour()">
            Ayuda
          </button>
          <button class="btn" type="button" (click)="salir()">Salir</button>
        </div>
      </aside>
      <main>
        <router-outlet />
      </main>
      <app-tutorial-host />
    </div>
  `,
  styles: [
    `
      .shell {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 240px 1fr;
        position: relative;
      }
      aside {
        background: #1a0c09;
        color: #f7f1e8;
        padding: 1.35rem 1.15rem 1.2rem;
        display: flex;
        flex-direction: column;
        gap: 1rem;
        min-height: 100vh;
      }
      .marca-row {
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }
      .marca {
        font-family: 'Fraunces', serif;
        font-size: 1.45rem;
        margin: 0;
        letter-spacing: -0.02em;
      }
      .usuario {
        display: grid;
        gap: 0.15rem;
        margin: 0;
        padding: 0.15rem 0.1rem 0.35rem;
      }
      .usuario__nombre {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #fff7f2;
        line-height: 1.2;
        text-transform: capitalize;
      }
      .usuario__rol {
        margin: 0;
        font-size: 0.92rem;
        color: #f0c9c4;
        font-weight: 600;
      }
      nav {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        margin: 0.15rem 0 0;
        flex: 1 1 auto;
      }
      nav a {
        color: #e8d8c8;
        text-decoration: none;
        padding: 0.5rem 0.65rem;
        border-radius: 8px;
        min-height: 2.4rem;
        display: flex;
        align-items: center;
        font-size: 0.98rem;
      }
      nav a.activo,
      nav a:hover {
        background: rgba(246, 239, 230, 0.12);
      }
      nav a:focus-visible,
      .btn:focus-visible {
        outline: 2px solid #f0c9c4;
        outline-offset: 2px;
      }
      .aside-acciones {
        display: grid;
        gap: 0.55rem;
        margin-top: 0.35rem;
        padding-top: 0.85rem;
        border-top: 1px solid rgba(247, 241, 232, 0.12);
      }
      main {
        padding: 1.75rem 1.75rem 2rem;
      }
      :host .sucursal {
        display: grid;
        gap: 0.45rem;
        margin-top: 0.2rem;
        padding: 0.85rem 0.9rem;
        border: 1px solid rgba(232, 180, 168, 0.32);
        border-radius: 14px;
        background:
          radial-gradient(120% 90% at 0% 0%, rgba(196, 92, 82, 0.18), transparent 55%),
          linear-gradient(165deg, rgba(255, 248, 244, 0.1), rgba(26, 12, 9, 0.35));
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
      }
      :host .sucursal-label {
        font-size: 0.7rem;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #f0c9c4;
        font-weight: 600;
      }
      :host .sucursal-campo {
        position: relative;
        display: block;
      }
      :host .sucursal-campo::after {
        content: '';
        position: absolute;
        right: 0.95rem;
        top: 50%;
        width: 0.42rem;
        height: 0.42rem;
        border-right: 2px solid #f0c9c4;
        border-bottom: 2px solid #f0c9c4;
        transform: translateY(-65%) rotate(45deg);
        pointer-events: none;
        transition: border-color 0.15s ease, transform 0.15s ease;
      }
      :host .sucursal:focus-within .sucursal-campo::after {
        border-color: #c45c52;
        transform: translateY(-40%) rotate(45deg);
      }
      :host .sucursal select {
        width: 100%;
        margin: 0;
        appearance: none;
        -webkit-appearance: none;
        -moz-appearance: none;
        border: 1px solid rgba(240, 201, 196, 0.42);
        border-radius: 10px;
        background-color: #2a1612;
        background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent 55%);
        color: #fff7f2;
        font: inherit;
        font-size: 0.95rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        line-height: 1.2;
        min-height: 2.75rem;
        padding: 0.55rem 2.35rem 0.55rem 0.9rem;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.07),
          0 1px 2px rgba(0, 0, 0, 0.22);
        cursor: pointer;
        transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
      }
      :host .sucursal select:hover {
        border-color: #e8b4a8;
        background-color: #341f1a;
      }
      :host .sucursal select:focus,
      :host .sucursal select:focus-visible {
        outline: none;
        border-color: #c45c52;
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.08),
          0 0 0 3px rgba(196, 92, 82, 0.32);
      }
      :host .sucursal select option {
        background: #1a0c09;
        color: #f7f1e8;
      }
      .btn {
        border: 1px solid rgba(247, 241, 232, 0.35);
        background: transparent;
        color: #f7f1e8;
        min-height: 2.6rem;
        border-radius: 10px;
        font: inherit;
        font-size: 0.95rem;
        cursor: pointer;
        width: 100%;
      }
      .ayuda {
        border-color: #c45c52;
        color: #f0c9c4;
      }
      @media (max-width: 800px) {
        .shell {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class PanelShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly permisos = inject(PermisosService);
  private readonly api = inject(ApiService);
  private readonly tutorial = inject(TutorialService);
  sucursales = signal<Sucursal[]>([]);
  sucursalId = signal(this.auth.sesion()?.sucursalActiva ?? '');

  ngOnInit() {
    this.permisos.cargar().subscribe();
    this.api.get<Sucursal[]>('/api/sucursales').subscribe((lista) => {
      this.sucursales.set(lista.filter((s) => s.activa));
      if (!this.sucursalId() && lista.length) {
        this.sucursalId.set(lista[0].id);
      }
    });
  }

  cambiar(id: string) {
    this.api.post('/api/sucursales/activa', { sucursalId: id }).subscribe({
      next: () => {
        this.sucursalId.set(id);
        this.auth.actualizarSucursal(id);
      },
    });
  }

  etiquetaRol(rol?: string): string {
    if (rol === 'dueno') return 'Propietario';
    if (rol === 'cajero') return 'Cajero';
    return rol ?? '';
  }

  repetirTour() {
    this.tutorial.start(true);
  }

  salir() {
    this.auth.logout().subscribe();
  }
}
