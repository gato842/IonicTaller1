import { SessionStore } from './session.store';

describe('SessionStore', () => {
  let session: SessionStore;

  beforeEach(() => {
    localStorage.clear();
    session = new SessionStore();
  });

  it('restores a valid JWT and removes an expired token and its username', () => {
    const validToken = tokenWithExpiration(Math.floor(Date.now() / 1000) + 60);
    session.save(validToken, 'ana');

    expect(session.hasValidSession()).toBe(true);
    expect(session.getUsername()).toBe('ana');
    expect(localStorage.getItem('prestamos.session.token')).toBe(validToken);

    session.save(tokenWithExpiration(1), 'ana');
    expect(session.hasValidSession()).toBe(false);
    expect(session.hadInvalidatedSession()).toBe(true);
    expect(localStorage.getItem('prestamos.session.username')).toBeNull();
  });
});

function tokenWithExpiration(expiration: number): string {
  return `e30.${btoa(JSON.stringify({ exp: expiration }))}.firma`;
}
