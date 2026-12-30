import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

type NotifyTone = 'success' | 'warning' | 'error';

const DURATIONS: Record<NotifyTone, number> = { success: 3000, warning: 5000, error: 6000 };

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string) {
    this.open(message, 'success');
  }

  warning(message: string) {
    this.open(message, 'warning');
  }

  error(message: string) {
    this.open(message, 'error');
  }

  private open(message: string, tone: NotifyTone) {
    this.snackBar.open(message, 'Cerrar', {
      duration: DURATIONS[tone],
      panelClass: [`notify-${tone}`],
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }
}
