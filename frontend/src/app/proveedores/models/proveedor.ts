export interface Proveedor {
  id: string;
  numero: number;
  nombre: string;
  nit: string;
  telefono: string;
  contacto: string;
  notas: string;
  activo: boolean;
  saldo?: string | number;
}

