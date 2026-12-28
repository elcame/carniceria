export interface LineaCompra {
  productoId: string;
  nombre: string;
  unidad: string;
  cantidad: number;
  costoUnitario: number;
}

export interface CompraProveedor {
  id: string;
  proveedorId: string;
  total: string | number;
  saldo: string | number;
  forma: string;
  estado: string;
  creadaEn: string;
}
