import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../nucleo/api.service';

@Component({
  selector: 'app-cajeros',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <header>
        <h1>Cajeros</h1>
        <p>Cree cuentas y asígnelas a una o varias sucursales.</p>
      </header>
      <form class="card-form" (ngSubmit)="crear()">
        <label>Nombre <input [(ngModel)]="form.nombre" name="nombre" required /></label>
        <label>Email <input type="email" [(ngModel)]="form.email" name="email" required /></label>
        <label>Contraseña <input type="password" [(ngModel)]="form.password" name="password" required /></label>
        <fieldset>
          <legend>Sucursales</legend>
          @for (s of sucursales(); track s.id) {
            <label class="check">
              <input type="checkbox" [checked]="form.sucursales.includes(s.id)" (change)="toggle(s.id, $event)" />
              {{ s.nombre }}
            </label>
          }
        </fieldset>
        @if (error()) { <p class="error">{{ error() }}</p> }
        <button class="btn primario" type="submit">Crear cajero</button>
      </form>
      <ul class="lista">
        @for (c of cajeros(); track c.id) {
          <li>
            {{ c.nombre }} ({{ c.email }}) — {{ c.activo ? 'activo' : 'inactivo' }}
            <button type="button" class="link" (click)="setActivo(c.id, !c.activo)">
              {{ c.activo ? 'Desactivar' : 'Activar' }}
            </button>
          </li>
        }
      </ul>
    </section>
  `,
})
export class CajerosComponent implements OnInit {
  private readonly api = inject(ApiService);
  sucursales = signal<any[]>([]);
  cajeros = signal<any[]>([]);
  form = { nombre: '', email: '', password: '', sucursales: [] as string[] };
  error = signal('');

  ngOnInit() {
    this.api.get<any[]>('/api/sucursales').subscribe((s) => this.sucursales.set(s));
    this.cargar();
  }

  cargar() {
    this.api.get<any[]>('/api/cajeros').subscribe((c) => this.cajeros.set(c));
  }

  toggle(id: string, ev: Event) {
    const checked = (ev.target as HTMLInputElement).checked;
    if (checked) this.form.sucursales = [...this.form.sucursales, id];
    else this.form.sucursales = this.form.sucursales.filter((x) => x !== id);
  }

  crear() {
    this.error.set('');
    this.api.post('/api/cajeros', this.form).subscribe({
      next: () => {
        this.form = { nombre: '', email: '', password: '', sucursales: [] };
        this.cargar();
      },
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo crear'),
    });
  }

  setActivo(id: string, activo: boolean) {
    this.api.patch(`/api/cajeros/${id}/activo`, { activo }).subscribe(() => this.cargar());
  }
}
