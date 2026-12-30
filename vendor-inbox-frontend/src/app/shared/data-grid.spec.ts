import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { DataGrid, GridColumn } from './data-grid';

interface Row {
  name: string;
  qty: number;
}

const columns: GridColumn<Row>[] = [
  { id: 'name', header: 'Nombre', text: (r) => r.name, sortable: true },
  { id: 'qty', header: 'Cantidad', text: (r) => String(r.qty), sortValue: (r) => r.qty, sortable: true },
];

@Component({
  imports: [DataGrid],
  template: `<app-data-grid
    [rows]="rows()"
    [columns]="columns"
    [loading]="loading()"
    [failed]="failed()"
    emptyTitle="Nada por acá"
    (rowClick)="clicked($event)"
    (retry)="retried()"
  />`,
})
class Host {
  rows = signal<Row[]>([]);
  loading = signal(false);
  failed = signal(false);
  columns = columns;
  clicked = vi.fn();
  retried = vi.fn();
}

function setup(rows: Row[]) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.rows.set(rows);
  fixture.detectChanges();
  return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
}

const search = (fixture: ReturnType<typeof setup>['fixture'], value: string) => {
  const input = (fixture.nativeElement as HTMLElement).querySelector('input[name=search]') as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
};

const bodyRows = (el: HTMLElement) => Array.from(el.querySelectorAll('tr.mat-mdc-row'));

describe('DataGrid', () => {
  it('shows the empty state, without search, when there are no rows', () => {
    const { el } = setup([]);
    expect(el.textContent).toContain('Nada por acá');
    expect(el.querySelector('input[name=search]')).toBeNull();
    expect(el.textContent).not.toContain('No hay resultados');
  });

  it('shows a different state when the search matches nothing', () => {
    const { fixture, el } = setup([{ name: 'Alfa', qty: 1 }]);
    search(fixture, 'zzz');
    expect(el.textContent).toContain('No hay resultados');
    expect(el.textContent).not.toContain('Nada por acá');
    expect(bodyRows(el).length).toBe(0);
    const clear = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Limpiar búsqueda'));
    (clear as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(bodyRows(el).length).toBe(1);
  });

  it('filters rows by the visible text of any column', () => {
    const { fixture, el } = setup([
      { name: 'Alfa', qty: 1 },
      { name: 'Beta', qty: 22 },
    ]);
    expect(bodyRows(el).length).toBe(2);
    search(fixture, 'bet');
    expect(bodyRows(el).length).toBe(1);
    search(fixture, '22');
    expect(bodyRows(el).length).toBe(1);
  });

  it('renders headers and sorts by a column', () => {
    const { fixture, el } = setup([
      { name: 'Beta', qty: 10 },
      { name: 'Alfa', qty: 2 },
    ]);
    expect(Array.from(el.querySelectorAll('th')).map((h) => h.textContent?.trim())).toEqual(['Nombre', 'Cantidad']);
    const first = () => bodyRows(el).map((r) => r.querySelector('td')?.textContent?.trim());
    const header = (text: string) => Array.from(el.querySelectorAll('th')).find((h) => h.textContent?.includes(text)) as HTMLElement;
    header('Cantidad').click();
    fixture.detectChanges();
    expect(first()).toEqual(['Alfa', 'Beta']);
    header('Cantidad').click();
    fixture.detectChanges();
    expect(first()).toEqual(['Beta', 'Alfa']);
  });

  it('paginates with Spanish labels and the 10, 25 and 50 sizes', () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ name: `Fila ${i}`, qty: i }));
    const { fixture, el } = setup(rows);
    expect(bodyRows(el).length).toBe(10);
    expect(el.querySelector('mat-paginator')?.textContent).toContain('Filas por página');
    expect(el.querySelector('mat-paginator')?.textContent).toContain('1 a 10 de 12');
    (el.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(bodyRows(el).length).toBe(2);
  });

  it('emits the clicked row and the retry request', () => {
    const { fixture, host, el } = setup([{ name: 'Alfa', qty: 1 }]);
    (bodyRows(el)[0] as HTMLElement).click();
    expect(host.clicked).toHaveBeenCalledWith({ name: 'Alfa', qty: 1 });
    host.failed.set(true);
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    (el.querySelector('[role=alert] button') as HTMLButtonElement).click();
    expect(host.retried).toHaveBeenCalled();
  });

  it('shows a loading skeleton while loading', () => {
    const { fixture, host, el } = setup([{ name: 'Alfa', qty: 1 }]);
    host.loading.set(true);
    fixture.detectChanges();
    expect(el.querySelector('[role=status]')).not.toBeNull();
    expect(bodyRows(el).length).toBe(0);
  });
});
