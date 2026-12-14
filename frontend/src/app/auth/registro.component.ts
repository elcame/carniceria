import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../nucleo/auth.service';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="auth">
      <a routerLink="/" class="volver">DíaNeto</a>
      <h1>Organizar mi carnicería</h1>
      <form (ngSubmit)="enviar()">
        <label>Su nombre <input [(ngModel)]="form.nombre" name="nombre" required /></label>
        <label>Email <input type="email" [(ngModel)]="form.email" name="email" required /></label>
        <label>Contraseña <input type="password" [(ngModel)]="form.password" name="password" required /></label>
        <label>Nombre del negocio <input [(ngModel)]="form.carniceriaNombre" name="carniceriaNombre" required /></label>
        <label>NIT o documento <input [(ngModel)]="form.nit" name="nit" /></label>
        <label>Teléfono <input [(ngModel)]="form.telefono" name="telefono" /></label>
        <label>Dirección <input [(ngModel)]="form.direccion" name="direccion" /></label>
        <label>Primera sucursal <input [(ngModel)]="form.sucursalNombre" name="sucursalNombre" placeholder="Principal" /></label>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        <button class="btn primario" type="submit">Crear cuenta</button>
      </form>
      <p><a routerLink="/ingresar">Ya tengo cuenta</a></p>
    </section>
  `,
})
export class RegistroComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  error = signal('');
  form = {
    nombre: '',
    email: '',
    password: '',
    carniceriaNombre: '',
    nit: '',
    telefono: '',
    direccion: '',
    sucursalNombre: 'Principal',
    sucursalDireccion: '',
  };

  enviar() {
    this.error.set('');
    this.auth.registro(this.form).subscribe({
      next: () => void this.router.navigateByUrl('/panel'),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo registrar'),
    });
  }
}
