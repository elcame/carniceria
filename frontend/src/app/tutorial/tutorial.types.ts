export type TutorialRol = 'dueno' | 'cajero' | 'ambos';

export interface TutorialPaso {
  id: string;
  titulo: string;
  texto: string;
  ancla?: string;
  ruta?: string;
  rol: TutorialRol;
  /** Permite usar el formulario/menú debajo de Clara */
  interactivo?: boolean;
  /** Id de acción que desbloquea "Sigamos" al guardar */
  accion?: string;
}

export interface TutorialEstado {
  completedAt?: string;
}
