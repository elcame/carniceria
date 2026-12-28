export type MedioPago = 'efectivo' | 'nequi' | 'transferencia';

export interface LineaTicket {
  productoId: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

export interface PagoDraft {
  medio: MedioPago;
  monto: number;
}

/** Resultado del cobro emitido por el modal de venta. */
export interface CobradoResult {
  ok: boolean;
  aviso?: string;
}

export interface Venta {
  id: string;
  consecutivo: number;
  total: string | number;
  pagado: string | number;
  saldo: string | number;
  estado: string;
  clienteId?: string;
  clienteNombre?: string;
  creadaEn: string;
}

/** Totales del día por medio (solo ventas vigentes). */
export interface ResumenVentasDia {
  efectivo: string | number;
  transferencias: string | number;
  total: string | number;
  cantidadVentas: number;
}

export interface ListadoVentasDia {
  ventas: Venta[];
  resumen: ResumenVentasDia;
}
