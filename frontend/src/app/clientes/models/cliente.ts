export interface Cliente {
  id: string;
  nombre: string;
  telefono: string;
  documento: string;
  saldo?: string | number;
}

export interface CompraCliente {
  ventaId: string;
  consecutivo: number;
  total: string | number;
  saldo?: string | number;
  estado: string;
  creadaEn: string;
  sucursalId: string;
}
