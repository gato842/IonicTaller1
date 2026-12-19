import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { Routes, UrlTree } from '@angular/router';

import { SessionStore } from './core/session.store';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'prestamos',
    canActivate: [
      (): boolean | UrlTree => {
        const session = inject(SessionStore);
        if (session.hasValidSession()) return true;
        const queryParams = session.hadInvalidatedSession() ? { sessionExpired: '1' } : undefined;
        return inject(Router).createUrlTree(['/home'], { queryParams });
      },
    ],
    loadComponent: () => import('./prestamos/prestamos.component').then((m) => m.PrestamosComponent),
  },
  {
    path: 'anular-devoluciones',
    canActivate: [
      (): boolean | UrlTree => {
        const session = inject(SessionStore);
        if (session.hasValidSession()) return true;
        const queryParams = session.hadInvalidatedSession() ? { sessionExpired: '1' } : undefined;
        return inject(Router).createUrlTree(['/home'], { queryParams });
      },
    ],
    loadComponent: () =>
      import('./devoluciones/anulacion-devoluciones.component').then((m) => m.AnulacionDevolucionesComponent),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];
