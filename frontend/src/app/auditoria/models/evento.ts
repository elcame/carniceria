export type AccionAuditoria = 'crear' | 'modificar' | 'eliminar' | 'anular';

export interface LineaStockAuditoria {
  tipo?: 'insumo' | 'resultado' | string;
  producto: string;
  unidad?: string;
  cantidad: string;
  precioUnitario?: string;
  subtotal?: string;
  stockAnterior: string;
  stockNuevo: string;
}

export interface EventoAuditoria {
  id: string;
  sucursalId?: string;
  sucursalNombre: string;
  usuarioId: string;
  usuarioNombre: string;
  rol: 'dueno' | 'cajero' | string;
  accion: AccionAuditoria;
  entidad: string;
  entidadId?: string;
  resumen: string;
  anterior?: Record<string, unknown> | null;
  nuevo?: Record<string, unknown> | null;
  creadoEn: string;
}

export interface RespuestaAuditoria {
  eventos: EventoAuditoria[];
  total: number;
  limit: number;
  offset: number;
  hayMas: boolean;
}

export interface UsuarioFiltro {
  id: string;
  nombre: string;
  rol: 'dueno' | 'cajero' | string;
}

export interface FiltrosAuditoria {
  desde: string;
  hasta: string;
  usuario: string;
  entidad: string;
}

export const ENTIDADES_AUDITORIA: ReadonlyArray<{ valor: string; etiqueta: string }> = [
  { valor: 'producto', etiqueta: 'Productos' },
  { valor: 'entrada', etiqueta: 'Ingresos de stock' },
  { valor: 'venta', etiqueta: 'Ventas' },
  { valor: 'preparacion', etiqueta: 'Preparación' },
  { valor: 'cliente', etiqueta: 'Clientes' },
  { valor: 'gasto', etiqueta: 'Gastos' },
  { valor: 'proveedor', etiqueta: 'Proveedores' },
  { valor: 'personal', etiqueta: 'Nómina (personal)' },
  { valor: 'rol_personal', etiqueta: 'Roles de nómina' },
  { valor: 'pago_personal', etiqueta: 'Pagos de nómina' },
  { valor: 'sucursal', etiqueta: 'Sucursales' },
  { valor: 'cajero', etiqueta: 'Cajeros' },
  { valor: 'negocio', etiqueta: 'Negocio' },
];

export const ETIQUETAS_ENTIDAD: Record<string, string> = Object.fromEntries(
  ENTIDADES_AUDITORIA.map((e) => [e.valor, e.etiqueta]),
);

export const ETIQUETAS_ACCION: Record<string, string> = {
  crear: 'Alta',
  modificar: 'Cambio',
  eliminar: 'Eliminación',
  anular: 'Anulación',
};

const ETIQUETAS_CAMPO: Record<string, string> = {
  nombre: 'Nombre',
  numero: 'Número',
  categoria: 'Categoría',
  uso: 'Uso',
  unidad: 'Unidad',
  precioVenta: 'Precio',
  activo: 'Estado',
  activa: 'Estado',
  estado: 'Estado',
  stock: 'Stock',
  costoPromedio: 'Costo prom.',
  costoUnitario: 'Costo unit.',
  cantidad: 'Cantidad',
  producto: 'Producto',
  proveedor: 'Proveedor',
  nota: 'Nota',
  consecutivo: 'Recibo',
  total: 'Total',
  motivo: 'Motivo',
  pesoResultado: 'Resultado',
  mermaKg: 'Merma (kg)',
  productoNuevo: 'Producto nuevo',
  telefono: 'Teléfono',
  documento: 'Documento',
  monto: 'Monto',
  fecha: 'Fecha',
  nombreEmpleado: 'Empleado',
  nit: 'NIT',
  contacto: 'Contacto',
  notas: 'Notas',
  descripcion: 'Descripción',
  rol: 'Rol',
  sucursal: 'Sucursal',
  sucursales: 'Sucursales',
  ganancia: 'Ganancia',
  fechaIngreso: 'Ingreso',
  diaPago: 'Día de pago',
  frecuenciaPago: 'Frecuencia',
  empleado: 'Empleado',
  fechaPago: 'Fecha de pago',
  periodo: 'Periodo',
  documentoNombre: 'Soporte',
  direccion: 'Dirección',
  formatoImpresion: 'Formato',
  email: 'Correo',
};

const CAMPOS_DINERO = new Set([
  'precioVenta',
  'costoPromedio',
  'costoUnitario',
  'total',
  'monto',
  'ganancia',
]);

export function etiquetaCampo(clave: string): string {
  return ETIQUETAS_CAMPO[clave] ?? clave;
}

export function formatearValor(clave: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') {
    if (clave === 'activo' || clave === 'activa') {
      return valor ? 'Activo' : 'Inactivo';
    }
    return valor ? 'Sí' : 'No';
  }
  if (Array.isArray(valor)) {
    return valor.map((x) => String(x)).join(', ') || '—';
  }
  const texto = String(valor);
  if (CAMPOS_DINERO.has(clave)) {
    const num = Number(texto);
    if (Number.isFinite(num)) {
      return '$' + Math.round(num).toLocaleString('es-CO');
    }
  }
  return texto;
}
