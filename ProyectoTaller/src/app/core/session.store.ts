import { Injectable } from '@angular/core';

const TOKEN_KEY = 'prestamos.session.token';
const USERNAME_KEY = 'prestamos.session.username';
const AUTHORITIES_KEY = 'prestamos.session.authorities';
const PROFILE_KEY = 'prestamos.session.profile';

export interface SessionProfile {
  username: string;
  nombre?: string;
  cedula?: number;
  roles: unknown;
  fecha?: string;
  status?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private invalidatedSession = false;

  getToken(): string | null {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      this.clear();
      return null;
    }
    if (!isValidJwt(token)) {
      this.clear();
      this.invalidatedSession = true;
      return null;
    }
    return token;
  }

  getUsername(): string | null {
    return this.getToken() ? localStorage.getItem(USERNAME_KEY) : null;
  }

  getAuthorities(): string[] {
    if (!this.getToken()) return [];
    try {
      const stored = localStorage.getItem(AUTHORITIES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as unknown;
        if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      // La autoridad se deriva del JWT si no existe una copia local utilizable.
    }
    return this.authoritiesFromToken(this.getToken());
  }

  getProfile(): SessionProfile | null {
    if (!this.getToken()) return null;
    try {
      return JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as SessionProfile | null;
    } catch {
      return null;
    }
  }

  isAdmin(): boolean {
    return this.getAuthorities().some((authority) =>
      ['ROLE_ADMIN', 'ADMIN', 'admin'].includes(authority),
    );
  }

  hasValidSession(): boolean {
    return this.getToken() !== null;
  }

  hadInvalidatedSession(): boolean {
    return this.invalidatedSession;
  }

  save(token: string, profileOrUsername: SessionProfile | string, authorities: string[] = []): void {
    const profile: SessionProfile = typeof profileOrUsername === 'string'
      ? { username: profileOrUsername, roles: authorities }
      : profileOrUsername;
    this.invalidatedSession = false;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USERNAME_KEY, profile.username);
    const resolvedAuthorities = authorities.length > 0
      ? authorities
      : this.authoritiesFromToken(token);
    localStorage.setItem(AUTHORITIES_KEY, JSON.stringify(resolvedAuthorities));
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }

  clear(): void {
    this.invalidatedSession = false;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USERNAME_KEY);
    localStorage.removeItem(AUTHORITIES_KEY);
    localStorage.removeItem(PROFILE_KEY);
  }

  private authoritiesFromToken(token: string | null): string[] {
    if (!token) return [];
    try {
      const payload = JSON.parse(decodeBase64Url(token.split('.')[1])) as Record<string, unknown>;
      const candidates = [payload['authorities'], payload['roles'], payload['role']];
      return candidates.flatMap((candidate) => {
        if (Array.isArray(candidate)) return candidate.filter((item): item is string => typeof item === 'string');
        if (typeof candidate === 'string') return [candidate];
        if (typeof candidate === 'object' && candidate !== null) {
          const authority = (candidate as Record<string, unknown>)['authority'];
          return typeof authority === 'string' ? [authority] : [];
        }
        return [];
      });
    } catch {
      return [];
    }
  }
}

function isValidJwt(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) return false;

  try {
    const payload = JSON.parse(decodeBase64Url(parts[1])) as unknown;
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return false;
    const expiration = (payload as Record<string, unknown>)['exp'];
    return typeof expiration !== 'number' || expiration > Date.now() / 1000;
  } catch {
    return false;
  }
}

function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return atob(padded);
}
