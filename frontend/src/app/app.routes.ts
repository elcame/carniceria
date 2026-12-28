import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './nucleo/auth.service';
import { authGuard, duenoGuard, seccionGuard } from './nucleo/auth.guard';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./landing/landing.component').then((m) => m.LandingComponent) },
  {
    path: 'preview-marca',
    loadComponent: () => import('./preview-marca/preview-marca.component').then((m) => m.PreviewMarcaComponent),
  },
  { path: 'ingresar', loadComponent: () => import('./auth/ingresar.component').then((m) => m.IngresarComponent) },
  { path: 'registro', loadComponent: () => import('./auth/registro.component').then((m) => m.RegistroComponent) },

  {
    path: 'panel',
    canActivate: [authGuard],
    loadComponent: () => import('./panel/panel-shell.component').then((m) => m.PanelShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => (inject(AuthService).esDueno() ? 'sucursales' : 'ventas'),
      },
      {
        path: 'sucursales',
        canActivate: [seccionGuard('sucursales')],
        loadComponent: () => import('./sucursales/sucursales.component').then((m) => m.SucursalesComponent),
      },
      {
        path: 'ventas',
        canActivate: [seccionGuard('ventas')],
        loadComponent: () => import('./ventas/ventas.component').then((m) => m.VentasComponent),
      },
      {
        path: 'proveedores',
        canActivate: [seccionGuard('proveedores')],
        loadComponent: () => import('./proveedores/proveedores.component').then((m) => m.ProveedoresComponent),
      },
      {
        path: 'inventario',
        canActivate: [seccionGuard('inventario')],
        loadComponent: () => import('./inventario/inventario.component').then((m) => m.InventarioComponent),
      },
      {
        path: 'ingreso',
        pathMatch: 'full',
        redirectTo: 'inventario',
      },
      {
        path: 'preparacion',
        canActivate: [seccionGuard('preparacion')],
        loadComponent: () => import('./preparacion/preparacion.component').then((m) => m.PreparacionComponent),
      },
      {
        path: 'clientes',
        canActivate: [seccionGuard('clientes')],
        loadComponent: () => import('./clientes/clientes.component').then((m) => m.ClientesComponent),
      },
      { path: 'gastos', pathMatch: 'full', redirectTo: 'resultado' },
      { path: 'impresion', pathMatch: 'full', redirectTo: 'ventas' },
      {
        path: 'nomina',
        canActivate: [seccionGuard('nomina')],
        loadComponent: () => import('./personal/personal.component').then((m) => m.PersonalComponent),
      },
      {
        path: 'acceso',
        canActivate: [seccionGuard('nomina')],
        loadComponent: () => import('./personal/acceso/acceso-pagina.component').then((m) => m.AccesoPaginaComponent),
      },
      {
        path: 'personal',
        pathMatch: 'full',
        redirectTo: 'nomina',
      },
      {
        path: 'cajeros',
        pathMatch: 'full',
        redirectTo: 'nomina',
      },
      {
        path: 'resultado',
        canActivate: [seccionGuard('resultado')],
        loadComponent: () => import('./resultado/resultado.component').then((m) => m.ResultadoComponent),
      },
      {
        path: 'auditoria',
        canActivate: [seccionGuard('auditoria')],
        loadComponent: () => import('./auditoria/auditoria.component').then((m) => m.AuditoriaComponent),
      },
      {
        path: 'negocio',
        canActivate: [duenoGuard],
        loadComponent: () => import('./negocio/negocio.component').then((m) => m.NegocioComponent),
      },
      {
        path: 'metodos-pago',
        canActivate: [duenoGuard],
        loadComponent: () => import('./metodos-pago/metodos-pago.component').then((m) => m.MetodosPagoComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
