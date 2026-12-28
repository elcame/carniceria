export type TutorialRol = 'dueno' | 'cajero' | 'ambos';

export interface TutorialPaso {
  id: string;
  titulo: string;
  texto: string;
  ancla?: string;
  ruta?: string;
  rol: TutorialRol;
  /** Deja usar el menú o el formulario detrás de la ayuda */
  interactivo?: boolean;
  /** Id de acción que desbloquea Siguiente al guardar */
  accion?: string;
}

export interface TutorialEstado {
  completedAt?: string;
}
