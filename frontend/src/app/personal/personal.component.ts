import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { FormularioPersonalComponent } from './formulario/formulario-personal.component';
import { ListadoPersonalComponent } from './listado/listado-personal.component';
import { Persona, RolPersonal } from './models/persona';
import { FormularioPagoComponent } from './pagos/formulario-pago.component';
import { HistorialPagosComponent } from './pagos/historial-pagos.component';
import { FormularioCuentaComponent } from './cuenta/formulario-cuenta.component';
import { FormularioRolComponent } from './roles/formulario-rol.component';
import { ListadoRolesComponent } from './roles/listado-roles.component';

@Component({
  selector: 'app-personal',
  standalone: true,
  imports: [
    FormularioPersonalComponent,
    ListadoPersonalComponent,
    FormularioRolComponent,
    ListadoRolesComponent,
    FormularioPagoComponent,
    HistorialPagosComponent,
    FormularioCuentaComponent,
  ],
  template: `
    <section class="page personal" data-tour="pagina-nomina">
      <header class="personal__intro">
        <div>
          <h1>Nómina</h1>
          <p>Roles, cuentas para entrar y los pagos del equipo.</p>
        </div>
        <button type="button" class="btn primario" data-tour="btn-nueva-persona" (click)="abrirPersona()">
          Nueva persona
        </button>
      </header>

      <div class="personal__stack">
        <app-listado-roles
          [roles]="roles()"
          (nuevo)="abrirRol(null)"
          (editar)="abrirRol($event)"
          (eliminar)="eliminarRol($event)"
        />
        <app-listado-personal
          [personas]="personas()"
          (editar)="abrirPersona($event)"
          (pagar)="abrirPago($event)"
          (historial)="abrirHistorial($event)"
          (cuenta)="abrirCuenta($event)"
        />
      </div>

      @if (modalRol()) {
        <div class="modal-fondo" (click)="cerrarRol()" role="presentation">
          <div class="modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>{{ rolEditando() ? 'Editar rol' : 'Nuevo rol' }}</h2>
              <button type="button" class="cerrar" (click)="cerrarRol()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-rol [inicial]="rolEditando()" (guardado)="onRolGuardado()" />
          </div>
        </div>
      }

      @if (modalPersona()) {
        <div class="modal-fondo" (click)="cerrarPersona()" role="presentation">
          <div class="modal modal--ancho" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>{{ personaEditando() ? 'Editar persona' : 'Nueva persona' }}</h2>
              <button type="button" class="cerrar" (click)="cerrarPersona()" aria-label="Cerrar">×</button>
            </header>
            @if (roles().length === 0) {
              <p class="aviso">Primero cree un rol (por ejemplo Preparador o Domiciliario).</p>
            } @else {
              <app-formulario-personal
                [roles]="roles()"
                [inicial]="personaEditando()"
                (guardado)="onPersonaGuardada()"
              />
            }
          </div>
        </div>
      }

      @if (personaPago(); as p) {
        <div class="modal-fondo" (click)="cerrarPago()" role="presentation">
          <div class="modal modal--ancho" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>Pagarle</h2>
              <button type="button" class="cerrar" (click)="cerrarPago()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-pago [persona]="p" (registrado)="onPagoRegistrado()" />
          </div>
        </div>
      }

      @if (personaCuenta(); as p) {
        <div class="modal-fondo" (click)="cerrarCuenta()" role="presentation">
          <div class="modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>Crear cuenta</h2>
              <button type="button" class="cerrar" (click)="cerrarCuenta()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-cuenta [persona]="p" (cerrado)="cerrarCuenta()" (creada)="onCuentaCreada()" />
          </div>
        </div>
      }

      @if (personaHistorial(); as p) {
        <div class="modal-fondo" (click)="cerrarHistorial()" role="presentation">
          <div class="modal modal--ancho" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>Historial de pagos</h2>
              <button type="button" class="cerrar" (click)="cerrarHistorial()" aria-label="Cerrar">×</button>
            </header>
            <app-historial-pagos [persona]="p" (eliminado)="cargar()" />
          </div>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .personal {
        max-width: 1100px;
      }
      .personal__intro {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem 1.5rem;
        flex-wrap: wrap;
        margin-bottom: 1.1rem;
      }
      .personal__intro h1 {
        margin: 0;
        font-size: clamp(1.75rem, 2.2vw, 2.1rem);
      }
      .personal__intro p {
        margin: 0.45rem 0 0;
        color: var(--muted);
        max-width: 40rem;
        line-height: 1.45;
      }
      .personal__intro .btn {
        min-height: 2.65rem;
        padding: 0.65rem 1.15rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .personal__stack {
        display: grid;
        gap: 1.15rem;
      }
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        display: grid;
        place-items: center;
        padding: 1rem;
        z-index: 40;
      }
      .modal {
        width: min(440px, 100%);
        max-height: min(92vh, 760px);
        overflow: auto;
        background: var(--paper);
        border-radius: 16px;
        padding: 1.15rem 1.25rem 1.3rem;
        display: grid;
        gap: 1rem;
        border: 1px solid var(--line);
        box-shadow: 0 28px 56px rgba(26, 12, 9, 0.28);
      }
      .modal--ancho {
        width: min(560px, 100%);
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .modal__cabecera h2 {
        margin: 0;
        font-size: 1.3rem;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.55rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
      }
      .aviso {
        margin: 0;
        color: var(--muted);
      }
    `,
  ],
})
export class PersonalComponent implements OnInit {
  private readonly api = inject(ApiService);
  roles = signal<RolPersonal[]>([]);
  personas = signal<Persona[]>([]);
  modalRol = signal(false);
  modalPersona = signal(false);
  rolEditando = signal<RolPersonal | null>(null);
  personaEditando = signal<Persona | null>(null);
  personaPago = signal<Persona | null>(null);
  personaHistorial = signal<Persona | null>(null);
  personaCuenta = signal<Persona | null>(null);

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<RolPersonal[]>('/api/roles-personal').subscribe({
      next: (r) => this.roles.set(r ?? []),
      error: () => this.roles.set([]),
    });
    this.api.get<Persona[]>('/api/personal').subscribe({
      next: (p) => this.personas.set(p ?? []),
      error: () => this.personas.set([]),
    });
  }

  abrirRol(rol: RolPersonal | null) {
    this.rolEditando.set(rol);
    this.modalRol.set(true);
  }

  cerrarRol() {
    this.modalRol.set(false);
    this.rolEditando.set(null);
  }

  onRolGuardado() {
    this.cerrarRol();
    this.cargar();
  }

  eliminarRol(rol: RolPersonal) {
    if (!confirm(`¿Eliminar el rol "${rol.nombre}"?`)) return;
    this.api.delete(`/api/roles-personal/${rol.id}`).subscribe({
      next: () => this.cargar(),
      error: (e) => alert(e?.error?.error ?? 'No se pudo eliminar'),
    });
  }

  abrirPersona(persona: Persona | null = null) {
    this.personaEditando.set(persona);
    this.modalPersona.set(true);
  }

  cerrarPersona() {
    this.modalPersona.set(false);
    this.personaEditando.set(null);
  }

  onPersonaGuardada() {
    this.cerrarPersona();
    this.cargar();
  }

  abrirPago(p: Persona) {
    this.personaPago.set(p);
  }

  cerrarPago() {
    this.personaPago.set(null);
    this.cargar();
  }

  onPagoRegistrado() {
    this.cerrarPago();
  }

  abrirHistorial(p: Persona) {
    this.personaHistorial.set(p);
  }

  cerrarHistorial() {
    this.personaHistorial.set(null);
  }

  abrirCuenta(p: Persona) {
    this.personaCuenta.set(p);
  }

  cerrarCuenta() {
    this.personaCuenta.set(null);
  }

  onCuentaCreada() {
    this.cerrarCuenta();
    this.cargar();
  }
}
