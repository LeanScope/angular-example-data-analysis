import { inject } from '@angular/core';
import { Router, type Routes } from '@angular/router';
import { authGuard, entryVariantGuard } from '@leanscope/app-kit-angular';
import { entryGuard } from './features/launch/entry.guard';

export const routes: Routes = [
  {
    // Sign-in with the user's LeanScope account. `authGuard` sends everyone here first, unless a
    // host application handed over a session (`?sessionToken=…`).
    path: 'login',
    loadComponent: () => import('./features/login/login-page').then((m) => m.LoginPage),
    title: 'Anmelden',
  },
  {
    // Joins a running session with its token or address, pasted into a masked field, after the
    // login (`loginRequired`): the session then opens right away.
    path: 'connect',
    canActivate: [authGuard],
    loadComponent: () =>
      import('@leanscope/app-kit-angular/ui').then((m) => m.SessionConnectPage),
    title: 'Mit Session verbinden',
  },
  {
    // The same page on the start page's address, `/?variant=token`: an app resource with
    // `variant = token` opens there, and a web host has only `/` to serve. `variant=login` needs no
    // route: the start page's guard asks for the login.
    path: '',
    pathMatch: 'full',
    canMatch: [entryVariantGuard('token')],
    canActivate: [authGuard],
    loadComponent: () =>
      import('@leanscope/app-kit-angular/ui').then((m) => m.SessionConnectPage),
    title: 'Mit Session verbinden',
  },
  {
    // The start of the app opened directly (see entryGuard): the app resources whose theme names the
    // address this app runs at, in local development e.g. http://localhost:4202/. A tile opens the
    // app's address, `/?repo=…&app=…`.
    path: '',
    pathMatch: 'full',
    canMatch: [entryVariantGuard('apps')],
    canActivate: [authGuard],
    data: { connectLink: true },
    loadComponent: () => import('@leanscope/app-kit-angular/ui').then((m) => m.AppsPage),
    title: 'Apps',
  },
  {
    // The analysis. It shows the session a host handed over (`?sessionToken=…`), the session of
    // the app resource the address names (`?repo=…&app=…`), or, in local development, a session
    // of the choreo in `.env`. Opened directly, the app goes on to
    // `/?variant=apps` (see entryGuard).
    //
    // It sits in the app shell of the kit (logo, breadcrumb, session light, account), which steps
    // aside on its own when the app is embedded in an iframe. The guard runs again when the
    // query changes, so another app's address opens that app's session.
    path: '',
    pathMatch: 'full',
    canActivate: [entryGuard],
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () => import('@leanscope/app-kit-angular/ui').then((m) => m.AppShell),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/analysis/analyse-page').then((m) => m.AnalysePage),
        title: 'Analyse',
      },
    ],
  },
  {
    // Every app resource (Custom Agentic Session App) the user reaches, of every address. For
    // local development: nothing links here.
    path: 'apps',
    canActivate: [authGuard],
    data: { scope: 'all', connectLink: true },
    loadComponent: () => import('@leanscope/app-kit-angular/ui').then((m) => m.AppsPage),
    title: 'Apps',
  },
  // Old links still work: the analysis was at /analyse, the report a page of its own.
  { path: 'analyse', redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/'], { queryParams }) },
  { path: 'report', redirectTo: () => inject(Router).parseUrl('/?view=report') },
  {
    // What is missing in the setup.
    path: 'setup',
    loadComponent: () => import('./pages/setup/setup-page').then((m) => m.SetupPage),
    title: 'Setup',
  },
  // Dev aid for OEM branding: components and charts in two brands side by side.
  {
    path: 'brand-check',
    loadComponent: () => import('./features/brand-check/brand-check').then((m) => m.BrandCheck),
    title: 'Brand-Check',
  },
  {
    path: 'brand-check/sample',
    loadComponent: () => import('./features/brand-check/brand-check').then((m) => m.BrandSample),
    title: 'Brand-Check · Muster',
  },
  {
    path: 'session',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/session/session-page').then((m) => m.SessionPage),
    title: 'Session (Debug)',
  },
  { path: '**', redirectTo: '' },
];
