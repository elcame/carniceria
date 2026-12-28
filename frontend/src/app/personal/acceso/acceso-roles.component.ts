import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../../nucleo/api.service';

interface Seccion {
  id: string;
  entrar: boolean;
  modificar: boolean;
}

interface RolAcceso {
  rolId: string;
  nombre: string;
  secciones: Seccion[];
}

const NOMBRES: Record<string, string> = {
  sucursales: 'Sucursales',
  nomina: 'Nómina',
  proveedores: 'Proveedores',
  ventas: 'Ventas',
  inventario: 'Inventario',
  preparacion: 'Preparación',
  clientes: 'Clientes',
  resultado: 'Resultado',
  auditoria: 'Auditoría',
};

const GRUPOS = [
  {
    titulo: 'En el mostrador',
    nota: 'El día a día. En Resultado, Cambiar muestra las cifras. En Inventario, el costo.',
    ids: ['ventas', 'inventario', 'preparacion', 'clientes', 'resultado'],
  },
  {
    titulo: 'Del negocio',
    nota: 'Sucursales, nómina, proveedores y auditoría.',
    ids: ['sucursales', 'nomina', 'proveedores', 'auditoria'],
  },
];

@Component({
  selector: 'app-acceso-roles',
  standalone: true,
  imports: [],
  template: `
    <section class="acceso">
      <header class="acceso__cabecera">
        <div>
          <p>La cuenta entra con lo que marque aquí. Entrar abre la pantalla. Cambiar deja crear, editar y borrar.</p>
        </div>
      </header>

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      @if (roles().length === 0) {
        <p class="vacio">Cree un rol para definir su acceso.</p>
      } @else {
        <div class="roles" role="tablist" aria-label="Roles">
          @for (rol of roles(); track rol.rolId) {
            <button
              type="button"
              class="rol"
              role="tab"
              [class.rol--activo]="rol.rolId === activoId()"
              [attr.aria-selected]="rol.rolId === activoId()"
              (click)="activoId.set(rol.rolId)"
            >
              <span>{{ rol.nombre }}</span>
              <small>{{ resumen(rol) }}</small>
            </button>
          }
        </div>

        @if (activo(); as rol) {
          <div class="panel" role="tabpanel">
            @for (grupo of grupos; track grupo.titulo) {
              <section class="grupo">
                <header>
                  <h3>{{ grupo.titulo }}</h3>
                  <p>{{ grupo.nota }}</p>
                </header>
                <ul>
                  @for (s of deGrupo(rol, grupo.ids); track s.id) {
                    <li [class.fila--activa]="s.entrar">
                      <span class="fila__nombre">{{ nombre(s.id) }}</span>
                      <span class="fila__toggles">
                        <button
                          type="button"
                          class="toggle"
                          [class.toggle--on]="s.entrar"
                          [attr.aria-pressed]="s.entrar"
                          (click)="marcarEntrar(rol, s)"
                        >
                          Entrar
                        </button>
                        <button
                          type="button"
                          class="toggle"
                          [class.toggle--on]="s.modificar"
                          [attr.aria-pressed]="s.modificar"
                          (click)="marcarModificar(rol, s)"
                        >
                          Cambiar
                        </button>
                      </span>
                    </li>
                  }
                </ul>
              </section>
            }
            <div class="pie">
              <p>{{ resumen(rol) }}</p>
              <button type="button" class="btn primario" [disabled]="guardando() === rol.rolId" (click)="guardar(rol)">
                {{
                  guardando() === rol.rolId ? 'Guardando…' : guardado() === rol.rolId ? 'Guardado' : 'Guardar acceso'
                }}
              </button>
            </div>
          </div>
        }
      }
    </section>
  `,
  styles: [
    `
      .acceso {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1.15rem 1.25rem 1.3rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
      }
      .acceso__cabecera p,
      .vacio {
        margin: 0;
        color: var(--muted);
        max-width: 40rem;
        line-height: 1.45;
      }
      .roles {
        display: flex;
        flex-wrap: wrap;
        gap: 0.55rem;
        margin-top: 1rem;
      }
      .rol {
        border: 1px solid var(--line);
        background: #fff;
        color: var(--ink);
        border-radius: 12px;
        padding: 0.55rem 0.8rem 0.5rem;
        text-align: left;
        cursor: pointer;
        font: inherit;
        min-width: 8.5rem;
      }
      .rol span {
        display: block;
        font-family: 'Fraunces', serif;
        font-size: 1.05rem;
        text-transform: capitalize;
      }
      .rol small {
        display: block;
        margin-top: 0.15rem;
        color: var(--muted);
        font-size: 0.78rem;
      }
      .rol--activo {
        border-color: var(--accent);
        background: rgba(139, 30, 24, 0.06);
      }
      .panel {
        margin-top: 0.9rem;
        display: grid;
        gap: 1rem;
      }
      .grupo header h3 {
        margin: 0;
        font-size: 1rem;
      }
      .grupo header p {
        margin: 0.2rem 0 0.55rem;
        color: var(--muted);
        font-size: 0.88rem;
      }
      .grupo ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.4rem;
      }
      .grupo li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.45rem 0.55rem 0.45rem 0.8rem;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: #fff;
      }
      .fila--activa {
        border-color: rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.04);
      }
      .fila__nombre {
        font-weight: 650;
      }
      .fila__toggles {
        display: flex;
        gap: 0.35rem;
        flex-shrink: 0;
      }
      .toggle {
        border: 1px solid #cfc0b0;
        background: #fff;
        color: #5a4338;
        border-radius: 999px;
        min-height: 2rem;
        padding: 0.2rem 0.75rem;
        font: inherit;
        font-size: 0.82rem;
        font-weight: 650;
        cursor: pointer;
      }
      .toggle--on {
        border-color: var(--accent);
        background: var(--accent);
        color: #fff7f0;
      }
      .pie {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .pie p {
        margin: 0;
        color: var(--muted);
      }
      .aviso-error {
        margin: 0.8rem 0 0;
        color: #8b1e18;
        font-weight: 600;
      }
      @media (max-width: 640px) {
        .grupo li {
          align-items: flex-start;
          flex-direction: column;
        }
      }
    `,
  ],
})
export class AccesoRolesComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly grupos = GRUPOS;
  roles = signal<RolAcceso[]>([]);
  activoId = signal('');
  error = signal('');
  guardando = signal('');
  guardado = signal('');

  ngOnInit() {
    this.cargar();
  }

  activo() {
    return this.roles().find((r) => r.rolId === this.activoId()) ?? this.roles()[0] ?? null;
  }

  cargar() {
    this.api.get<RolAcceso[]>('/api/acceso/roles').subscribe({
      next: (r) => {
        const lista = r ?? [];
        this.roles.set(lista);
        if (!lista.some((x) => x.rolId === this.activoId())) {
          this.activoId.set(lista[0]?.rolId ?? '');
        }
      },
      error: (e) => this.error.set(e?.error?.error ?? 'No se pudo cargar el acceso'),
    });
  }

  deGrupo(rol: RolAcceso, ids: string[]) {
    return ids.map((id) => rol.secciones.find((s) => s.id === id)).filter((s): s is Seccion => !!s);
  }

  resumen(rol: RolAcceso) {
    const entra = rol.secciones.filter((s) => s.entrar).length;
    const cambia = rol.secciones.filter((s) => s.modificar).length;
    return `Entra a ${entra} · cambia en ${cambia}`;
  }

  nombre(id: string) {
    return NOMBRES[id] ?? id;
  }

  marcarEntrar(rol: RolAcceso, s: Seccion) {
    s.entrar = !s.entrar;
    if (!s.entrar) s.modificar = false;
    this.guardado.set('');
    this.roles.set([...this.roles()]);
    void rol;
  }

  marcarModificar(rol: RolAcceso, s: Seccion) {
    s.modificar = !s.modificar;
    if (s.modificar) s.entrar = true;
    this.guardado.set('');
    this.roles.set([...this.roles()]);
    void rol;
  }

  guardar(rol: RolAcceso) {
    this.error.set('');
    this.guardando.set(rol.rolId);
    this.api.put(`/api/roles-personal/${rol.rolId}/secciones`, { secciones: rol.secciones }).subscribe({
      next: () => {
        this.guardando.set('');
        this.guardado.set(rol.rolId);
      },
      error: (e) => {
        this.guardando.set('');
        this.error.set(e?.error?.error ?? 'No se pudo guardar el acceso');
      },
    });
  }
}
