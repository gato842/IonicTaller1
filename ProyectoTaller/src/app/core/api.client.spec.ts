import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { ApiClient } from './api.client';
import type { Loan, ReturnEntry } from './loan.model';
import { SessionStore } from './session.store';

describe('ApiClient', () => {
  let api: ApiClient;
  let http: HttpTestingController;
  let session: SessionStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
      ],
    });
    api = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionStore);
  });

  afterEach(() => http.verify());

  it('saves a session only after a successful login response with a token', async () => {
    const token = validToken();
    const login = api.login('ana', 'secreto');
    const request = http.expectOne(`${environment.apiUrl}/auth/login`);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ login: 'ana', password: 'secreto' });
    expect(request.request.headers.get('Accept')).toBe('application/json');
    expect(request.request.headers.get('Content-Type')).toBe('application/json');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({
      username: 'ana',
      message: 'Inicio de sesión exitoso.',
      cedula: 12345678,
      user: 'Ana Ejemplo',
      token,
      fecha: 'fecha del servidor',
      rolDto: [],
      status: true,
    });

    await expect(login).resolves.toMatchObject({ token, username: 'ana', cedula: 12345678, nombre: 'Ana Ejemplo' });
    expect(session.getToken()).toBe(token);
    expect(session.getProfile()).toMatchObject({ username: 'ana', nombre: 'Ana Ejemplo' });
  });

  it('reports backend credentials errors and network failures distinctly', async () => {
    const rejectedLogin = api.login('ana', 'incorrecta');
    http.expectOne(`${environment.apiUrl}/auth/login`).flush(
      { message: 'Usuario o contraseña incorrectas.', status: false },
      { status: 401, statusText: 'Unauthorized' },
    );
    await expect(rejectedLogin).rejects.toThrow('Usuario o contraseña incorrectas.');

    const disconnectedLogin = api.login('ana', 'secreto');
    http.expectOne(`${environment.apiUrl}/auth/login`).error(new ProgressEvent('error'));
    await expect(disconnectedLogin).rejects.toThrow(/No se pudo conectar con el servidor/);
  });

  it('rejects a successful HTTP response without the required token', async () => {
    const login = api.login('ana', 'secreto');
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({ status: true });

    await expect(login).rejects.toThrow('respuesta de inicio de sesión no válida');
    expect(session.getToken()).toBeNull();
  });

  it('does not authenticate when the backend status is false', async () => {
    const login = api.login('ana', 'secreto');
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({ status: false, token: validToken() });

    await expect(login).rejects.toThrow('Verifica tus credenciales');
    expect(session.getToken()).toBeNull();
  });

  it('sends the bearer token and clears the session when a protected call returns 401', () => {
    session.save(validToken(), 'ana');
    api.getPendingLoans().subscribe({ error: () => undefined });
    const request = http.expectOne(`${environment.apiUrl}/mprestamos/get`);

    expect(request.request.method).toBe('GET');
    expect(request.request.body).toBeNull();
    expect(request.request.headers.get('Accept')).toBe('application/json');
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${validToken()}`);
    request.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(session.hasValidSession()).toBe(false);
  });

  it('accepts an empty loan list and preserves nullable backend relations', async () => {
    session.save(validToken(), 'ana');
    const loansPromise = new Promise<Loan[]>((resolve, reject) => {
      api.getPendingLoans().subscribe({ next: resolve, error: reject });
    });
    http.expectOne(`${environment.apiUrl}/mprestamos/get`).flush([
      {
        codp: 20,
        fecha: null,
        fini: null,
        ffin: null,
        tipopres: 1,
        estado: 1,
        usuario: null,
        ci: null,
        dprestamos: [{ coddp: 21, estado: 1, ejemplar: null }],
      },
    ]);
    await expect(loansPromise).resolves.toMatchObject([
      { codp: 20, usuario: null, ci: null, dprestamos: [{ coddp: 21, ejemplar: null }] },
    ]);

    const emptyLoans = new Promise<Loan[]>((resolve, reject) => {
      api.getPendingLoans().subscribe({ next: resolve, error: reject });
    });
    http.expectOne(`${environment.apiUrl}/mprestamos/get`).flush([]);
    await expect(emptyLoans).resolves.toEqual([]);
  });

  it('loads the authenticated user returns and parses borrower and returned copies', async () => {
    session.save(validToken(), 'ana');
    const returnsPromise = new Promise<ReturnEntry[]>((resolve, reject) => {
      api.getReturns(1).subscribe({ next: resolve, error: reject });
    });
    const request = http.expectOne((candidate) =>
      candidate.url === `${environment.apiUrl}/mdevol/get` && candidate.params.get('estado') === '1',
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${validToken()}`);
    request.flush([
      {
        codd: 31,
        fecha: '2026-12-18T10:00:00.000Z',
        estado: 1,
        mprestamo: { codp: 20, ci: { ci: 1234, persona: { codper: 2, nombre: 'Ana', ap: 'Paz', am: null } } },
        usuario: { username: 'ana' },
        detalles: [{ coddv: 44, ejemplar: { codinv: 71, estado: 1, disponible: 1, texto: { codt: 9, titulo: 'Libro', isbn: '123' } } }],
      },
    ]);

    await expect(returnsPromise).resolves.toMatchObject([
      {
        codd: 31,
        estado: 1,
        mprestamo: { codp: 20, ci: { ci: 1234, persona: { nombre: 'Ana', ap: 'Paz' } } },
        detalles: [{ coddv: 44, ejemplar: { codinv: 71, texto: { titulo: 'Libro' } } }],
      },
    ]);
  });

  it('sends an authenticated PATCH to annul a return and parses the result', async () => {
    session.save(validToken(), 'ana');
    const result = new Promise<ReturnEntry>((resolve, reject) => {
      api.cancelReturn(31).subscribe({ next: resolve, error: reject });
    });
    const request = http.expectOne(`${environment.apiUrl}/mdevol/31/anular`);

    expect(request.request.method).toBe('PATCH');
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${validToken()}`);
    request.flush({ codd: 31, fecha: '2026-12-18T10:00:00.000Z', estado: 0, mprestamo: null, usuario: null, detalles: [] });

    await expect(result).resolves.toMatchObject({ codd: 31, estado: 0 });
  });

  it('shows malformed array entries as a response error instead of an empty list', async () => {
    session.save(validToken(), 'ana');
    const result = new Promise<Loan[]>((resolve, reject) => {
      api.getPendingLoans().subscribe({ next: resolve, error: reject });
    });
    http.expectOne(`${environment.apiUrl}/mprestamos/get`).flush([null]);

    await expect(result).rejects.toThrow('formato no válido');
  });
});

function validToken(): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  return `e30.${payload}.firma`;
}
