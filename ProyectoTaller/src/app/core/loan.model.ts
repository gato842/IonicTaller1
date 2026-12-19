export interface LoanPerson {
  codper: number | null;
  nombre: string | null;
  ap: string | null;
  am: string | null;
}

export interface LoanCi {
  ci: number | null;
  persona: LoanPerson | null;
}

export interface LoanUser {
  username: string;
}

export interface LoanText {
  codt: number | null;
  titulo: string | null;
  isbn: string | null;
}

export interface LoanCopy {
  codinv: number | null;
  estado: number | null;
  disponible: number | null;
  texto: LoanText | null;
}

export interface LoanDetail {
  coddp: number | null;
  estado: number | null;
  ejemplar: LoanCopy | null;
}

export interface Loan {
  codp: number | null;
  fecha: string | null;
  fini: string | null;
  ffin: string | null;
  tipopres: number | null;
  estado: number | null;
  usuario: LoanUser | null;
  ci: LoanCi | null;
  dprestamos: LoanDetail[];
}

export function loanStatusLabel(status: number | null): string {
  if (status === 1) return 'Activo';
  if (status === 0) return 'Anulado';
  return 'No disponible';
}

export function detailStatusLabel(status: number | null): string {
  if (status === 1) return 'Pendiente';
  if (status === 0) return 'Devuelto o anulado';
  return 'No disponible';
}

export function availabilityLabel(available: number | null): string {
  if (available === 1) return 'Disponible';
  if (available === 0) return 'Prestado';
  return 'No disponible';
}


export interface ReturnDetail {
  coddv: number | null;
  ejemplar: LoanCopy | null;
}

export interface ReturnEntry {
  codd: number | null;
  fecha: string | null;
  estado: number | null;
  mprestamo: { codp: number | null; ci: LoanCi | null } | null;
  usuario: LoanUser | null;
  detalles: ReturnDetail[];
}

export function returnStatusLabel(status: number | null): string {
  if (status === 1) return 'Activa';
  if (status === 0) return 'Anulada';
  return 'No disponible';
}