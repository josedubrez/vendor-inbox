import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, computed, contentChild, input, linkedSignal, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { SpanishPaginatorIntl } from './paginator-intl';
import { StateMessage } from './state-message';

export interface GridColumn<T> {
  id: string;
  header: string;
  text: (row: T) => string;
  sortValue?: (row: T) => string | number;
  sortable?: boolean;
}

export interface GridCellContext<T> {
  $implicit: T;
  column: string;
}

@Component({
  selector: 'app-data-grid',
  imports: [
    NgTemplateOutlet,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    StateMessage,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: SpanishPaginatorIntl }],
  template: `
    <div class="overflow-hidden rounded-card border border-rule bg-card">
      @if (loading()) {
        <app-state-message kind="loading" />
      } @else if (failed()) {
        <app-state-message kind="error" [title]="failedTitle()" [hint]="failedHint()">
          <button mat-stroked-button type="button" (click)="retry.emit()">Reintentar</button>
        </app-state-message>
      } @else if (rows().length === 0) {
        <app-state-message kind="empty" [title]="emptyTitle()" [hint]="emptyHint()" />
      } @else {
        <div class="border-b border-rule p-3">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="w-full sm:max-w-sm">
            <mat-icon matPrefix class="mr-2 ml-3 text-ink-faint">search</mat-icon>
            <mat-label>{{ searchLabel() }}</mat-label>
            <input matInput type="search" name="search" [value]="query()" (input)="setQuery($event)" />
          </mat-form-field>
        </div>
        @if (filtered().length === 0) {
          <app-state-message
            kind="empty"
            icon="search_off"
            title="No hay resultados"
            hint="Probá con otra palabra o limpiá la búsqueda."
          >
            <button mat-stroked-button type="button" (click)="clearQuery()">Limpiar búsqueda</button>
          </app-state-message>
        } @else {
          <div class="overflow-x-auto">
            <table mat-table matSort class="w-full" [dataSource]="visible()" [matSortActive]="sort().active" [matSortDirection]="sort().direction" (matSortChange)="setSort($event)">
              @for (c of columns(); track c.id) {
                <ng-container [matColumnDef]="c.id">
                  <th mat-header-cell *matHeaderCellDef mat-sort-header [disabled]="!c.sortable">{{ c.header }}</th>
                  <td mat-cell *matCellDef="let row">
                    @if (cell(); as template) {
                      <ng-container *ngTemplateOutlet="template; context: { $implicit: row, column: c.id }" />
                    } @else {
                      {{ c.text(row) }}
                    }
                  </td>
                </ng-container>
              }
              <tr mat-header-row *matHeaderRowDef="displayed()"></tr>
              <tr
                mat-row
                *matRowDef="let row; columns: displayed()"
                class="cursor-pointer"
                tabindex="0"
                (click)="rowClick.emit(row)"
                (keydown.enter)="rowClick.emit(row)"
              ></tr>
            </table>
          </div>
          <mat-paginator
            [length]="filtered().length"
            [pageSize]="pageSize()"
            [pageIndex]="pageIndex()"
            [pageSizeOptions]="[10, 25, 50]"
            (page)="setPage($event)"
          />
        }
      }
    </div>
  `,
})
export class DataGrid<T extends object> {
  readonly rows = input.required<T[]>();
  readonly columns = input.required<GridColumn<T>[]>();
  readonly loading = input(false);
  readonly failed = input(false);
  readonly failedTitle = input('No pudimos cargar los datos');
  readonly failedHint = input('Revisá tu conexión y probá de nuevo.');
  readonly emptyTitle = input('Todavía no hay datos');
  readonly emptyHint = input('');
  readonly searchLabel = input('Buscar');
  readonly initialSort = input<Sort>({ active: '', direction: '' });

  readonly rowClick = output<T>();
  readonly retry = output<void>();

  protected readonly cell = contentChild<TemplateRef<GridCellContext<T>>>('cell');

  protected readonly query = signal('');
  protected readonly sort = linkedSignal<Sort>(() => this.initialSort());
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  protected readonly displayed = computed(() => this.columns().map((c) => c.id));

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.rows();
    }
    const columns = this.columns();
    return this.rows().filter((row) => columns.some((c) => c.text(row).toLowerCase().includes(q)));
  });

  private readonly sorted = computed(() => {
    const { active, direction } = this.sort();
    const column = this.columns().find((c) => c.id === active);
    if (!column || !direction) {
      return this.filtered();
    }
    const value = column.sortValue ?? column.text;
    const factor = direction === 'asc' ? 1 : -1;
    return [...this.filtered()].sort((a, b) => {
      const left = value(a);
      const right = value(b);
      const order =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), 'es');
      return order * factor;
    });
  });

  protected readonly visible = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.sorted().slice(start, start + this.pageSize());
  });

  protected setQuery(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
    this.pageIndex.set(0);
  }

  protected clearQuery() {
    this.query.set('');
    this.pageIndex.set(0);
  }

  protected setSort(sort: Sort) {
    this.sort.set(sort);
    this.pageIndex.set(0);
  }

  protected setPage(event: PageEvent) {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }
}
