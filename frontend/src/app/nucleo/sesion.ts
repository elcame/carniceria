export interface Sesion {
  usuarioId: string;
  carniceriaId: string;
  sucursalActiva: string;
  rol: 'dueno' | 'cajero';
  nombre: string;
  email: string;
  csrfToken: string;
}
