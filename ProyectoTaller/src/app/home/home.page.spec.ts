import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ApiClient } from '../core/api.client';
import { SessionStore } from '../core/session.store';

import { HomePage } from './home.page';

describe('HomePage', () => {
  const api = { login: vi.fn() };
  const session = {
    hasValidSession: vi.fn().mockReturnValue(false),
    hadInvalidatedSession: vi.fn().mockReturnValue(false),
  };

  beforeEach(async () => {
    api.login.mockReset();
    session.hasValidSession.mockReturnValue(false);
    session.hadInvalidatedSession.mockReturnValue(false);
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        provideRouter([]),
        { provide: ApiClient, useValue: api },
        { provide: SessionStore, useValue: session },
      ],
    }).compileComponents();
  });

  it('requires both fields before calling the login API', async () => {
    const fixture = TestBed.createComponent(HomePage);
    const page = fixture.componentInstance;

    await page.submitLogin();

    expect(api.login).not.toHaveBeenCalled();
    expect(page.loginForm.touched).toBe(true);
  });

  it('does not send duplicate login requests while one is processing', async () => {
    api.login.mockRejectedValue(new Error('fallo de prueba'));
    const page = TestBed.createComponent(HomePage).componentInstance;
    page.loginForm.setValue({ login: 'ana', password: 'secreto' });

    await Promise.all([page.submitLogin(), page.submitLogin()]);

    expect(api.login).toHaveBeenCalledTimes(1);
  });
});
