import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/angular';

import { ApiClient, getApiErrorMessage } from '../core/api.client';
import { availabilityLabel, detailStatusLabel, loanStatusLabel } from '../core/loan.model';
import type { Loan } from '../core/loan.model';
import { SessionStore } from '../core/session.store';

@Component({
  selector: 'app-prestamos',
  templateUrl: './prestamos.component.html',
  styleUrls: ['./prestamos.component.scss'],
  imports: [
    RouterLink,
    IonButton,
  IonButtons,
    IonButtons,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonHeader,
    IonItem,
    IonLabel,
    IonList,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
    IonRefresher,
    IonRefresherContent,
  ],
})
export class PrestamosComponent {
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);

  loans: Loan[] = [];
  loading = false;
  hasLoaded = false;
  errorMessage = '';

  get username(): string {
    return this.session.getUsername() ?? '';
  }

  get profile(): ReturnType<SessionStore['getProfile']> {
    return this.session.getProfile();
  }

  readonly loanStatusLabel = loanStatusLabel;
  readonly detailStatusLabel = detailStatusLabel;
  readonly availabilityLabel = availabilityLabel;

  borrowerName(loan: Loan): string {
    const person = loan.ci?.persona;
    const name = [person?.nombre, person?.ap, person?.am]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .join(' ')
      .trim();
    return name || 'No disponible';
  }

  ionViewWillEnter(): void {
    this.loadLoans();
  }

  loadLoans(): void {
    if (this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    this.api.getPendingLoans().subscribe({
      next: (loans) => {
        this.loans = loans;
        this.loading = false;
        this.hasLoaded = true;
      },
      error: (error: unknown) => {
        this.errorMessage = getApiErrorMessage(error);
        this.loading = false;
        this.hasLoaded = true;
      },
    });
  }

  refresh(event: CustomEvent): void {
    this.errorMessage = '';
    this.api.getPendingLoans().subscribe({
      next: (loans) => {
        this.loans = loans;
        this.hasLoaded = true;
        (event.target as HTMLIonRefresherElement).complete();
      },
      error: (error: unknown) => {
        this.errorMessage = getApiErrorMessage(error);
        this.hasLoaded = true;
        (event.target as HTMLIonRefresherElement).complete();
      },
    });
  }

  logout(): void {
    this.session.clear();
    void this.router.navigateByUrl('/home', { replaceUrl: true });
  }

  formatDate(value: string | null | undefined): string {
    if (!value) return 'No disponible';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'No disponible';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
  }
}
