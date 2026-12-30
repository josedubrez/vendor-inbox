import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, firstValueFrom, map, of, tap } from 'rxjs';
import { AuthUser, LoginRequest, LoginResponse } from '../api.models';

const BASE = '/api/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<AuthUser | null>(null);

  readonly user = this.current.asReadonly();
  readonly isAuthenticated = computed(() => this.current() !== null);
  readonly canSubmit = computed(() => {
    const role = this.current()?.role;
    return role === 'ADMIN' || role === 'ANALYST';
  });

  login(request: LoginRequest) {
    return this.http.post<LoginResponse>(`${BASE}/login`, request).pipe(
      map((response) => response.user),
      tap((user) => this.current.set(user)),
    );
  }

  async restore(): Promise<void> {
    const user = await firstValueFrom(
      this.http.get<AuthUser>(`${BASE}/me`).pipe(catchError(() => of(null))),
    );
    this.current.set(user);
  }

  logout() {
    return this.http.post<void>(`${BASE}/logout`, {}).pipe(
      catchError(() => of(undefined)),
      tap(() => this.clear()),
      map(() => undefined),
    );
  }

  clear() {
    this.current.set(null);
  }
}
