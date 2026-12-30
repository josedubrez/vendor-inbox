import { Routes } from '@angular/router';
import { DocumentDetail } from './document-detail';
import { Inbox } from './inbox';

export const routes: Routes = [
  { path: '', component: Inbox },
  { path: 'documents/:id', component: DocumentDetail },
  { path: '**', redirectTo: '' },
];
