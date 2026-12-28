export interface DiaVenta {
  fecha: string;
  total: string | number;
  cantidad: number;
}

export interface LineaDia {
  nombre: string;
  unidad: string;
  cantidad: string | number;
  subtotal: string | number;
}

export interface VentaDia {
  id: string;
  consecutivo: number;
  clienteNombre: string;
  hora: string;
  total: string | number;
  items: LineaDia[];
}

export interface ResumenResultado {
  desde: string;
  hasta: string;
  sucursalId?: string;
  ventas: string | number;
  costoVendido: string | number;
  gastos: string | number;
  resultado: string | number;
  dias?: DiaVenta[];
}

export interface Gasto {
  id: string;
  sucursalId: string;
  categoria: string;
  monto: string | number;
  nota: string;
  nombreEmpleado: string;
  fecha: string;
}

export interface SucursalOpcion {
  id: string;
  nombre: string;
}

export interface PeriodoResultado {
  desde: string;
  hasta: string;
  sucursalId: string;
}

export const CATEGORIAS_GASTO = [
  { id: 'nomina', etiqueta: 'Nómina' },
  { id: 'luz', etiqueta: 'Luz' },
  { id: 'arriendo', etiqueta: 'Arriendo' },
  { id: 'agua', etiqueta: 'Agua' },
  { id: 'otro', etiqueta: 'Otro' },
] as const;

export function etiquetaCategoria(id: string) {
  return CATEGORIAS_GASTO.find((c) => c.id === id)?.etiqueta ?? id;
}
