export interface ExistenciaPreparacion {
  productoId: string;
  nombre: string;
  cantidad: string;
  uso?: 'terminado' | 'preparacion';
  precioVenta?: string | number;
  costoPromedio?: string;
}

export interface Preparacion {
  id: string;
  productoResultadoId: string;
  insumoNombre: string;
  productoNombre: string;
  pesoResultado: string | number;
  mermaKg: string | number;
  costoSugerido?: string | number | null;
  precioVentaAplicado: string | number;
  creadaEn: string;
}

export interface LineaPreparacion {
  productoId: string;
  nombre: string;
  peso: string | number;
  precio?: string | number;
}

export interface PreparacionDetalle {
  id: string;
  insumos: LineaPreparacion[];
  resultados: LineaPreparacion[];
}

export interface InsumoBorrador {
  productoId: string;
  peso: number;
}

export interface ResultadoBorrador {
  nuevo: boolean;
  productoId: string;
  nombre: string;
  precio: number;
  peso: number;
  actualizarPrecio: boolean;
}
