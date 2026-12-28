export type UsoProducto = 'terminado' | 'preparacion';

export interface Producto {
  id: string;
  numero: number;
  nombre: string;
  categoria: string;
  unidad: string;
  precioVenta: string | number;
  activo: boolean;
  uso: UsoProducto;
}

export interface Existencia {
  productoId: string;
  numero: number;
  nombre: string;
  categoria: string;
  unidad: string;
  uso: UsoProducto;
  precioVenta: string | number;
  cantidad: string | number;
  costoPromedio?: string | number;
}
