import { Routes } from '@angular/router';
import { DocumentDetail } from './document-detail';
import { Documents } from './documents';
import { Inbox } from './inbox';
import { authGuard, loginGuard } from './core/auth.guard';
import { Login } from './login';
import { Shell } from './shell';

export const routes: Routes = [
  { path: 'login', component: Login, canActivate: [loginGuard] },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', component: Inbox },
      { path: 'documentos', component: Documents },
      { path: 'documentos/:id', component: DocumentDetail },
    ],
  },
  { path: '**', redirectTo: '' },
];
