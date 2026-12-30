import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  it.each([
    ['success', 3000],
    ['warning', 5000],
    ['error', 6000],
  ] as const)('shows %s messages for %i ms at the bottom center', (tone, duration) => {
    const open = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: MatSnackBar, useValue: { open } }] });
    TestBed.inject(NotificationService)[tone]('Listo');
    expect(open).toHaveBeenCalledWith('Listo', 'Cerrar', {
      duration,
      panelClass: [`notify-${tone}`],
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  });
});
