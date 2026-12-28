import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { Observable, from, switchMap } from 'rxjs';
import { tap } from 'rxjs/operators';
import { firebaseAuth } from '../../nucleo/firebase';
import { AuthService } from '../../nucleo/auth.service';
import { Sesion } from '../../nucleo/sesion';

export interface GooglePendiente {
  necesitaNegocio: true;
  email: string;
  nombre: string;
}

export type GoogleRespuesta = Sesion | GooglePendiente;

export function esPendiente(r: GoogleRespuesta): r is GooglePendiente {
  return 'necesitaNegocio' in r && r.necesitaNegocio === true;
}

@Injectable({ providedIn: 'root' })
export class GoogleAuthService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  entrar(): Observable<GoogleRespuesta> {
    return from(this.token()).pipe(
      switchMap((idToken) =>
        this.http.post<GoogleRespuesta>('/api/auth/google', { idToken }, { withCredentials: true }),
      ),
      tap((r) => {
        if (!esPendiente(r)) this.auth.guardarSesion(r);
      }),
    );
  }

  crearNegocio(carniceriaNombre: string): Observable<Sesion> {
    return from(this.token()).pipe(
      switchMap((idToken) =>
        this.http.post<Sesion>(
          '/api/auth/google/registro',
          { idToken, carniceriaNombre },
          { withCredentials: true },
        ),
      ),
      tap((s) => this.auth.guardarSesion(s)),
    );
  }

  async cerrarFirebase() {
    if (firebaseAuth.currentUser) await signOut(firebaseAuth);
  }

  private async token() {
    const proveedor = new GoogleAuthProvider();
    proveedor.setCustomParameters({ prompt: 'select_account' });
    const credencial = await signInWithPopup(firebaseAuth, proveedor);
    return credencial.user.getIdToken();
  }
}
