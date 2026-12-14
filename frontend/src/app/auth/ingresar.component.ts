import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../nucleo/auth.service';

@Component({
  selector: 'app-ingresar',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="auth">
      <a routerLink="/" class="volver">DíaNeto</a>
      <h1>Ingresar</h1>
      <form (ngSubmit)="enviar()">
        <label>Email <input type="email" [(ngModel)]="email" name="email" required /></label>
        <label>Contraseña <input type="password" [(ngModel)]="password" name="password" required /></label>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        <button class="btn primario" type="submit">Entrar</button>
      </form>
      <p><a routerLink="/registro">Crear cuenta de carnicería</a></p>
    </section>
  `,
})
export class IngresarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  email = '';
  password = '';
  error = signal('');

  enviar() {
    this.error.set('');
    this.auth.login(this.email, this.password).subscribe({
      next: () => void this.router.navigateByUrl('/panel'),
      error: (e) => this.error.set(e.error?.error ?? 'No se pudo ingresar'),
    });
  }
}
