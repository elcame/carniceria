export interface LineaFactura {
  nombre: string;
  unidad: string;
  cantidad: string | number;
  precio: string | number;
  subtotal: string | number;
}

export interface PagoFactura {
  medio: string;
  monto: string | number;
  creadoEn: string;
}

export interface FacturaCompra {
  consecutivo: number;
  estado: string;
  negocio: string;
  nit: string;
  telefono: string;
  direccion: string;
  sucursal: string;
  cajero: string;
  cliente: string;
  fecha: string;
  total: string | number;
  pagado: string | number;
  saldo: string | number;
  items: LineaFactura[];
  pagos: PagoFactura[];
}
