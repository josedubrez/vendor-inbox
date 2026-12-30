const FIELD_LABELS: Record<string, string> = {
  issuerName: 'Emisor',
  documentNumber: 'Número',
  issueDate: 'Fecha de emisión',
  dueDate: 'Vencimiento',
  subtotal: 'Subtotal',
  tax: 'Impuestos',
  total: 'Total',
  currency: 'Moneda',
};

const WARNING_LABELS: Record<string, string> = {
  'Total does not match subtotal + tax': 'El total no coincide con subtotal más impuestos',
  'Due date is before issue date': 'El vencimiento es anterior a la emisión',
  'Total is negative': 'El total es negativo',
};

const REASON_RULES: [RegExp, (match: RegExpMatchArray) => string][] = [
  [/^Overdue by (\d+) day\(s\)$/, (m) => `Vencido hace ${m[1]} día(s)`],
  [/^Due in (\d+) days?(?:\(s\))?$/, (m) => `Vence en ${m[1]} día(s)`],
  [/^High amount \((.+)\)$/, (m) => `Monto alto (${m[1]})`],
  [
    /^Validation issues: (\d+) missing field\(s\), (\d+) warning\(s\)$/,
    (m) => `Problemas de validación: ${m[1]} dato(s) faltante(s), ${m[2]} aviso(s)`,
  ],
  [/^No urgency or validation issues$/, () => 'Sin urgencia ni problemas de validación'],
];

export function fieldLabel(name: string): string {
  return FIELD_LABELS[name] ?? name;
}

export function warningLabel(warning: string): string {
  return WARNING_LABELS[warning] ?? warning;
}

export function priorityReasonLabel(reason: string | null | undefined): string | null {
  if (!reason) {
    return null;
  }
  return reason
    .split('; ')
    .map((part) => {
      for (const [pattern, translate] of REASON_RULES) {
        const match = part.match(pattern);
        if (match) {
          return translate(match);
        }
      }
      return part;
    })
    .join('; ');
}
