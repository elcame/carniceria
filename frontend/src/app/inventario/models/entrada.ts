export interface TopProductoEntrada {
  productoId: string;
  productoNombre: string;
  cantidad: string | number;
  monto: string | number;
}

export interface TopProveedorEntrada {
  proveedorId: string;
  proveedorNombre: string;
  monto: string | number;
}

export interface ResumenEntradas {
  año: number;
  mes: number;
  inversionTotal: string | number;
  topCantidad: TopProductoEntrada | null;
  topMonto: TopProductoEntrada | null;
  topProveedor: TopProveedorEntrada | null;
}

export interface Entrada {
  id: string;
  sucursalId: string;
  productoId: string;
  productoNombre: string;
  proveedorId?: string;
  proveedorNombre?: string;
  cantidad: string | number;
  costoUnitario: string | number;
  monto: string | number;
  nota: string;
  creadaEn: string;
}
