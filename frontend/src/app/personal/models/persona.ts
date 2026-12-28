export type FrecuenciaPago = 'mensual' | 'quincenal';
export type EstadoPago = 'faltan' | 'hoy' | 'vencido';

export interface RolPersonal {
  id: string;
  nombre: string;
  descripcion: string;
}

export interface Persona {
  id: string;
  rolId: string;
  rolNombre: string;
  sucursalId?: string;
  sucursalNombre?: string;
  nombre: string;
  telefono: string;
  ganancia: string | number;
  fechaIngreso?: string | null;
  diaPago: number;
  frecuenciaPago: FrecuenciaPago;
  activo: boolean;
  proximoPago?: string | null;
  etiquetaProximo?: string;
  diasParaPago: number;
  estadoPago: EstadoPago;
  montoSugerido: string | number;
  ultimoPago?: string | null;
  pagadoMes: boolean;
  usuarioId?: string;
  email?: string;
}

export interface PagoPersonal {
  id: string;
  personalId: string;
  fechaPago: string;
  monto: string | number;
  periodoEtiqueta: string;
  nota: string;
  documentoNombre?: string;
  documentoTipo?: string;
  tieneDocumento: boolean;
}
