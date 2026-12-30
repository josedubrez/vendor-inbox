import { fieldLabel, priorityReasonLabel, warningLabel } from './localize';

describe('localize', () => {
  it('translates every part of a combined priority reason', () => {
    expect(
      priorityReasonLabel('Overdue by 12 day(s); Validation issues: 0 missing field(s), 1 warning(s)'),
    ).toBe('Vencido hace 12 día(s); Problemas de validación: 0 dato(s) faltante(s), 1 aviso(s)');
  });

  it('translates due dates, high amounts and the clean case', () => {
    expect(priorityReasonLabel('Due in 1 day(s)')).toBe('Vence en 1 día(s)');
    expect(priorityReasonLabel('Due in 5 days')).toBe('Vence en 5 día(s)');
    expect(priorityReasonLabel('High amount (2000000)')).toBe('Monto alto (2000000)');
    expect(priorityReasonLabel('No urgency or validation issues')).toBe('Sin urgencia ni problemas de validación');
  });

  it('keeps unknown reasons and returns null when there is none', () => {
    expect(priorityReasonLabel('Something new')).toBe('Something new');
    expect(priorityReasonLabel(null)).toBeNull();
    expect(priorityReasonLabel('')).toBeNull();
  });

  it('translates known warnings and field names and keeps unknown ones', () => {
    expect(warningLabel('Total is negative')).toBe('El total es negativo');
    expect(warningLabel('Other warning')).toBe('Other warning');
    expect(fieldLabel('dueDate')).toBe('Vencimiento');
    expect(fieldLabel('customField')).toBe('customField');
  });
});
