import { FacturaCompra } from '../models/factura';

function pesos(valor: string | number | null | undefined) {
  const n = Number(valor ?? 0);
  const entero = Number.isFinite(n) ? Math.round(n) : 0;
  return entero.toLocaleString('es-CO');
}

function cantidad(valor: string | number | null | undefined) {
  const n = Number(valor ?? 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('es-CO', { maximumFractionDigits: 3 });
}

function texto(valor: string | null | undefined) {
  return (valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function medio(valor: string) {
  if (valor === 'nequi') return 'Nequi';
  if (valor === 'transferencia') return 'Transferencia';
  if (valor === 'efectivo') return 'Efectivo';
  return valor || '—';
}

function fecha(valor: string) {
  if (!valor) return '—';
  return valor.replace('T', ' ').slice(0, 16);
}

export function descargarFactura(factura: FacturaCompra) {
  const lineas = (factura.items ?? [])
    .map(
      (it) => `<tr>
        <td>${texto(it.nombre)}</td>
        <td class="num">${cantidad(it.cantidad)} ${texto(it.unidad)}</td>
        <td class="num">${pesos(it.precio)}</td>
        <td class="num">${pesos(it.subtotal)}</td>
      </tr>`,
    )
    .join('');
  const pagos = (factura.pagos ?? [])
    .map(
      (p) => `<tr>
        <td>${fecha(p.creadoEn)}</td>
        <td>${texto(medio(p.medio))}</td>
        <td class="num">${pesos(p.monto)}</td>
      </tr>`,
    )
    .join('');
  const anulada = factura.estado === 'anulada' ? ' · Anulada' : '';
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Factura ${factura.consecutivo}</title>
  <style>
    body { font-family: Georgia, "Times New Roman", serif; color: #1a0c09; margin: 2rem auto; max-width: 720px; }
    h1 { font-size: 1.6rem; margin: 0; }
    .negocio { color: #5a4338; margin: 0.2rem 0 1.2rem; }
    table { width: 100%; border-collapse: collapse; margin-top: 0.6rem; }
    th, td { text-align: left; padding: 0.45rem 0.3rem; border-bottom: 1px solid #e4d7c8; }
    th { font-size: 0.75rem; letter-spacing: 0.04em; text-transform: uppercase; color: #5a4338; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .totales { margin-top: 1rem; margin-left: auto; width: 16rem; }
    .totales div { display: flex; justify-content: space-between; padding: 0.25rem 0; }
    .saldo { font-weight: 700; }
    h2 { font-size: 1rem; margin: 1.4rem 0 0.2rem; }
  </style>
</head>
<body>
  <h1>${texto(factura.negocio)}</h1>
  <p class="negocio">
    NIT ${texto(factura.nit)}<br />
    ${texto(factura.direccion)}<br />
    Tel. ${texto(factura.telefono)} · ${texto(factura.sucursal)}
  </p>
  <p>
    <strong>Factura #${factura.consecutivo}${anulada}</strong><br />
    Fecha: ${fecha(factura.fecha)}<br />
    Cliente: ${texto(factura.cliente || 'Sin cliente')}<br />
    Atendió: ${texto(factura.cajero)}
  </p>
  <table>
    <thead>
      <tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Precio</th><th class="num">Subtotal</th></tr>
    </thead>
    <tbody>${lineas}</tbody>
  </table>
  <div class="totales">
    <div><span>Total</span><span>${pesos(factura.total)}</span></div>
    <div><span>Abonado</span><span>${pesos(factura.pagado)}</span></div>
    <div class="saldo"><span>Debe</span><span>${pesos(factura.saldo)}</span></div>
  </div>
  ${
    pagos
      ? `<h2>Abonos</h2>
  <table>
    <thead><tr><th>Fecha</th><th>Medio</th><th class="num">Monto</th></tr></thead>
    <tbody>${pagos}</tbody>
  </table>`
      : ''
  }
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `factura-${factura.consecutivo}.html`;
  enlace.click();
  URL.revokeObjectURL(url);
}
