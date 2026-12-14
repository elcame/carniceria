import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './nucleo/auth.service';
import { authGuard, duenoGuard } from './nucleo/auth.guard';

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
        canActivate: [duenoGuard],
        loadComponent: () => import('./sucursales/sucursales.component').then((m) => m.SucursalesComponent),
      },
      { path: 'ventas', loadComponent: () => import('./ventas/ventas.component').then((m) => m.VentasComponent) },
      {
        path: 'proveedores',
        canActivate: [duenoGuard],
        loadComponent: () => import('./proveedores/proveedores.component').then((m) => m.ProveedoresComponent),
      },
      {
        path: 'inventario',
        loadComponent: () => import('./inventario/inventario.component').then((m) => m.InventarioComponent),
      },
      {
        path: 'ingreso',
        canActivate: [duenoGuard],
        loadComponent: () => import('./inventario/ingreso.component').then((m) => m.IngresoComponent),
      },
      {
        path: 'preparacion',
        loadComponent: () => import('./preparacion/preparacion.component').then((m) => m.PreparacionComponent),
      },
      {
        path: 'clientes',
        loadComponent: () => import('./clientes/clientes.component').then((m) => m.ClientesComponent),
      },
      { path: 'gastos', loadComponent: () => import('./gastos/gastos.component').then((m) => m.GastosComponent) },
      {
        path: 'impresion',
        loadComponent: () => import('./impresion/impresion.component').then((m) => m.ImpresionComponent),
      },
      {
        path: 'nomina',
        canActivate: [duenoGuard],
        loadComponent: () => import('./personal/personal.component').then((m) => m.PersonalComponent),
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
        canActivate: [duenoGuard],
        loadComponent: () => import('./resultado/resultado.component').then((m) => m.ResultadoComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
