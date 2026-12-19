import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { Observable } from 'rxjs';
import { catchError, map, throwError } from 'rxjs';

import { environment } from '../../environments/environment';

import type { Loan, LoanCi, LoanCopy, LoanDetail, LoanPerson, LoanText, LoanUser, ReturnDetail, ReturnEntry } from './loan.model';
import { SessionStore } from './session.store';

interface AuthenticatedUser {
  token: string;
  username: string;
  authorities: string[];
  cedula?: number;
  nombre?: string;
  rolDto?: unknown;
  fecha?: string;
  status?: boolean;
}

class ApiClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiClientError';
  }
}

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);

  login(login: string, password: string): Promise<AuthenticatedUser> {
    return new Promise((resolve, reject) => {
      this.http
        .post<unknown>(this.url('/auth/login'), { login, password }, {
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        })
        .pipe(
          map((response) => {
            if (!isRecord(response) || response['status'] === false) {
              throw new ApiClientError('No se pudo iniciar sesión. Verifica tus credenciales.');
            }
            const token = response['token'];
            if (typeof token !== 'string' || token.trim().length === 0) {
              throw new ApiClientError('El servidor devolvió una respuesta de inicio de sesión no válida.');
            }
            const normalizedToken = token.trim();
            const responseUsername = response['username'];
            const username = typeof responseUsername === 'string' ? responseUsername : login;
            const authorities = parseAuthorities(response['rolDto']);
            const cedula = typeof response['cedula'] === 'number' ? response['cedula'] : undefined;
            const nombre = typeof response['user'] === 'string' ? response['user'] : undefined;
            const fecha = typeof response['fecha'] === 'string' ? response['fecha'] : undefined;
            this.session.save(normalizedToken, {
              username, nombre, cedula, roles: response['rolDto'] ?? [], fecha,
              status: typeof response['status'] === 'boolean' ? response['status'] : undefined,
            }, authorities);
            return {
              token: normalizedToken,
              username,
              authorities,
              cedula,
              nombre,
              rolDto: response['rolDto'],
              fecha,
              status: true,
            };
          }),
          catchError((error: unknown) => throwError(() => this.toApiError(error, false))),
        )
        .subscribe({ next: resolve, error: reject });
    });
  }

  getPendingLoans(): Observable<Loan[]> {
    const token = this.session.getToken();
    if (!token) {
      void this.router.navigate(['/home'], {
        queryParams: { sessionExpired: '1' },
        replaceUrl: true,
      });
      return throwError(() => new ApiClientError('Tu sesión terminó. Inicia sesión nuevamente.'));
    }

    return this.http
      .get<unknown>(this.url('/mprestamos/get'), { headers: { Accept: 'application/json' } })
      .pipe(
        map((response) => {
          if (!Array.isArray(response)) {
            throw new ApiClientError('El servidor devolvió una lista de préstamos no válida.');
          }
          const records = response.filter(isRecord);
          if (records.length !== response.length) {
            throw new ApiClientError('El servidor devolvió elementos de préstamo con un formato no válido.');
          }
          if (!environment.production) {
            console.debug(`GET /mprestamos/get: ${records.length} préstamo(s) recibido(s).`);
          }
          return records.map(parseLoan);
        }),
        catchError((error: unknown) => {
          return throwError(() => this.toApiError(error, true));
        }),
      );
  }

  getReturns(status?: 0 | 1): Observable<ReturnEntry[]> {
    if (!this.session.getToken()) {
      void this.router.navigate(['/home'], {
        queryParams: { sessionExpired: '1' },
        replaceUrl: true,
      });
      return throwError(() => new ApiClientError('Tu sesiÃ³n terminÃ³. Inicia sesiÃ³n nuevamente.'));
    }

    let params = new HttpParams();
    if (status !== undefined) params = params.set('estado', status);
    return this.http
      .get<unknown>(this.url('/mdevol/get'), {
        headers: { Accept: 'application/json' },
        params,
      })
      .pipe(
        map((response) => {
          if (!Array.isArray(response) || response.some((item) => !isRecord(item))) {
            throw new ApiClientError('El servidor devolviÃ³ una lista de devoluciones no vÃ¡lida.');
          }
          return response.map((item) => parseReturn(item as Record<string, unknown>));
        }),
        catchError((error: unknown) => throwError(() => this.toApiError(error, true))),
      );
  }

  cancelReturn(codd: number): Observable<ReturnEntry> {
    if (!this.session.getToken()) {
      void this.router.navigate(['/home'], {
        queryParams: { sessionExpired: '1' },
        replaceUrl: true,
      });
      return throwError(() => new ApiClientError('Tu sesiÃ³n terminÃ³. Inicia sesiÃ³n nuevamente.'));
    }

    return this.http
      .patch<unknown>(this.url(`/mdevol/${codd}/anular`), {}, {
        headers: { Accept: 'application/json' },
      })
      .pipe(
        map((response) => {
          if (!isRecord(response)) {
            throw new ApiClientError('El servidor devolviÃ³ una anulaciÃ³n no vÃ¡lida.');
          }
          return parseReturn(response);
        }),
        catchError((error: unknown) => throwError(() => this.toApiError(error, true))),
      );
  }

  private url(path: string): string {
    return `${environment.apiUrl.replace(/\/+$/, '')}${path}`;
  }

  private toApiError(error: unknown, protectedRequest: boolean): ApiClientError {
    if (error instanceof ApiClientError) return error;
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new ApiClientError(
          `No se pudo conectar con el servidor en ${environment.apiUrl}. Revisa que el backend esté iniciado, que el puerto sea 5430, el Wi-Fi/CORS y la IPv4.`,
        );
      }
      if (error.status === 401 && protectedRequest) {
        return new ApiClientError('Tu sesión terminó. Inicia sesión nuevamente.');
      }
      if (error.status === 401) {
        return new ApiClientError(
          this.readServerMessage(error) ?? 'Usuario o contraseña incorrectos.',
        );
      }
      if (error.status === 403) {
        return new ApiClientError('No tienes permisos para realizar esta operación.');
      }
      if (error.status === 409) {
        return new ApiClientError(this.readServerMessage(error) ?? 'Existe un conflicto con la operación solicitada.');
      }
      if (error.status === 404) {
        return new ApiClientError(this.readServerMessage(error) ?? 'No se encontró el recurso solicitado.');
      }
      if (error.status >= 400 && error.status < 500) {
        return new ApiClientError(this.readServerMessage(error) ?? 'Los datos enviados no son válidos.');
      }
      if (error.status >= 500) {
        return new ApiClientError('El servidor tuvo un problema. Inténtalo nuevamente.');
      }
    }
    return new ApiClientError('Ocurrió un error inesperado. Inténtalo nuevamente.');
  }

  private readServerMessage(error: HttpErrorResponse): string | null {
    const body = error.error;
    if (typeof body === 'string' && body.trim()) return body.trim();
    if (isRecord(body)) {
      for (const key of ['message', 'error', 'detail', 'mensaje']) {
        if (typeof body[key] === 'string' && body[key].trim()) return body[key].trim();
      }
      if (Array.isArray(body['errors'])) {
        const messages = body['errors']
          .filter(isRecord)
          .map((item) => item['defaultMessage'] ?? item['message'])
          .filter((item): item is string => typeof item === 'string');
        if (messages.length) return messages.join(' ');
      }
    }
    return null;
  }

}

export function getApiErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado. Inténtalo nuevamente.';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseAuthorities(rolDto: unknown): string[] {
  if (Array.isArray(rolDto)) {
    return rolDto.flatMap((role) => {
      if (typeof role === 'string') return [role];
      if (isRecord(role)) {
        for (const key of ['authority', 'nombre', 'name', 'rol']) {
          if (typeof role[key] === 'string') return [role[key]];
        }
      }
      return [];
    });
  }
  if (typeof rolDto === 'string') return [rolDto];
  if (isRecord(rolDto)) {
    for (const key of ['authority', 'nombre', 'name', 'rol']) {
      if (typeof rolDto[key] === 'string') return [rolDto[key]];
    }
  }
  return [];
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function nullableDate(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function parseReturn(value: Record<string, unknown>): ReturnEntry {
  const rawLoan = value['mprestamo'];
  const rawDetails = Array.isArray(value['detalles']) ? value['detalles'] : [];
  return {
    codd: nullableNumber(value['codd']),
    fecha: nullableDate(value['fecha']),
    estado: nullableNumber(value['estado']),
    mprestamo: isRecord(rawLoan)
      ? { codp: nullableNumber(rawLoan['codp']), ci: parseCi(rawLoan['ci']) }
      : null,
    usuario: parseUser(value['usuario']),
    detalles: rawDetails.filter(isRecord).map(parseReturnDetail),
  };
}

function parseReturnDetail(value: Record<string, unknown>): ReturnDetail {
  const rawCopy = value['ejemplar'];
  return {
    coddv: nullableNumber(value['coddv']),
    ejemplar: isRecord(rawCopy) ? parseCopy(rawCopy) : null,
  };
}

function parseLoan(value: Record<string, unknown>): Loan {
  const details = Array.isArray(value['dprestamos']) ? value['dprestamos'] : [];
  return {
    codp: nullableNumber(value['codp']),
    fecha: nullableDate(value['fecha']),
    fini: nullableDate(value['fini']),
    ffin: nullableDate(value['ffin']),
    tipopres: nullableNumber(value['tipopres']),
    estado: nullableNumber(value['estado']),
    usuario: parseUser(value['usuario']),
    ci: parseCi(value['ci']),
    dprestamos: details.filter(isRecord).map(parseDetail),
  };
}

function parseUser(value: unknown): LoanUser | null {
  return isRecord(value) && typeof value['username'] === 'string'
    ? { username: value['username'] }
    : null;
}

function parseCi(value: unknown): LoanCi | null {
  if (!isRecord(value)) return null;
  return {
    ci: nullableNumber(value['ci']),
    persona: parsePerson(value['persona']),
  };
}

function parsePerson(value: unknown): LoanPerson | null {
  if (!isRecord(value)) return null;
  return {
    codper: nullableNumber(value['codper']),
    nombre: nullableString(value['nombre']),
    ap: nullableString(value['ap']),
    am: nullableString(value['am']),
  };
}

function parseDetail(value: Record<string, unknown>): LoanDetail {
  const rawItem = value['ejemplar'];
  return {
    coddp: nullableNumber(value['coddp']),
    estado: nullableNumber(value['estado']),
    ejemplar: isRecord(rawItem) ? parseCopy(rawItem) : null,
  };
}

function parseCopy(value: Record<string, unknown>): LoanCopy {
  return {
    codinv: nullableNumber(value['codinv']),
    estado: nullableNumber(value['estado']),
    disponible: nullableNumber(value['disponible']),
    texto: parseText(value['texto']),
  };
}

function parseText(value: unknown): LoanText | null {
  if (!isRecord(value)) return null;
  return {
    codt: nullableNumber(value['codt']),
    titulo: nullableString(value['titulo']),
    isbn: nullableString(value['isbn']),
  };
}
