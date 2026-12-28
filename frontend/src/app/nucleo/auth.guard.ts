import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { PermisosService } from './permisos.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.autenticado()) return true;
  return router.createUrlTree(['/ingresar']);
};

export const duenoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.esDueno()) return true;
  return router.createUrlTree(['/panel/ventas']);
};

export function seccionGuard(seccion: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const permisos = inject(PermisosService);
    const router = inject(Router);
    const decidir = () => {
      if (auth.esDueno() || permisos.entrar(seccion)) return true;
      const otra = permisos.primera();
      if (otra === seccion) return true;
      return router.createUrlTree(['/panel', otra]);
    };
    if (auth.esDueno() || permisos.listo()) return decidir();
    return permisos.cargar().pipe(map(() => decidir()));
  };
}
