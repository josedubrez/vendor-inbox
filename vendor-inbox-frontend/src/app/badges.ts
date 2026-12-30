const BASE = 'inline-block rounded-full px-2 py-0.5 text-xs font-semibold';

export function priorityClass(priority: string | null): string {
  switch (priority) {
    case 'P0':
      return `${BASE} bg-red-100 text-red-800`;
    case 'P1':
      return `${BASE} bg-orange-100 text-orange-800`;
    case 'P2':
      return `${BASE} bg-yellow-100 text-yellow-800`;
    case 'P3':
      return `${BASE} bg-slate-100 text-slate-700`;
    default:
      return `${BASE} bg-slate-50 text-slate-400`;
  }
}

export function processingClass(status: string): string {
  return status === 'CLASSIFIED'
    ? `${BASE} bg-emerald-100 text-emerald-800`
    : status === 'NEEDS_REVIEW'
      ? `${BASE} bg-amber-100 text-amber-800`
      : `${BASE} bg-slate-100 text-slate-600`;
}

export function syncClass(status: string): string {
  return status === 'PENDING_SYNC'
    ? `${BASE} bg-sky-100 text-sky-800`
    : `${BASE} bg-slate-100 text-slate-600`;
}
