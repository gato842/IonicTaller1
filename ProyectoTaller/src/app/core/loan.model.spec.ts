import { availabilityLabel, detailStatusLabel, loanStatusLabel } from './loan.model';

describe('loan status labels', () => {
  it('translates the numeric states documented by the backend', () => {
    expect(loanStatusLabel(1)).toBe('Activo');
    expect(loanStatusLabel(0)).toBe('Anulado');
    expect(detailStatusLabel(1)).toBe('Pendiente');
    expect(detailStatusLabel(0)).toBe('Devuelto o anulado');
    expect(availabilityLabel(1)).toBe('Disponible');
    expect(availabilityLabel(0)).toBe('Prestado');
  });

  it('handles null or unknown values without inventing a state', () => {
    expect(loanStatusLabel(null)).toBe('No disponible');
    expect(detailStatusLabel(null)).toBe('No disponible');
    expect(availabilityLabel(null)).toBe('No disponible');
    expect(loanStatusLabel(9)).toBe('No disponible');
  });
});
