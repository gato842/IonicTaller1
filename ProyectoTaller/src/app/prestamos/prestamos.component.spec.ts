import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ApiClient } from '../core/api.client';
import { SessionStore } from '../core/session.store';

import { PrestamosComponent } from './prestamos.component';

describe('PrestamosComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrestamosComponent],
      providers: [
        provideRouter([]),
        { provide: ApiClient, useValue: { getPendingLoans: () => ({ subscribe: () => undefined }) } },
        { provide: SessionStore, useValue: { getUsername: () => 'usuario', getProfile: () => null } },
      ],
    }).compileComponents();
  });

  it('formats missing and invalid dates without throwing', () => {
    const component = TestBed.createComponent(PrestamosComponent).componentInstance;

    expect(component.formatDate(null)).toBe('No disponible');
    expect(component.formatDate('fecha inválida')).toBe('No disponible');
  });
});
