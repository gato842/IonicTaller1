import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  AlertController,
  IonBadge,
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
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { ApiClient, getApiErrorMessage } from '../core/api.client';
import type { ReturnEntry } from '../core/loan.model';
import { returnStatusLabel } from '../core/loan.model';
import { SessionStore } from '../core/session.store';

@Component({
  selector: 'app-anulacion-devoluciones',
  templateUrl: './anulacion-devoluciones.component.html',
  styleUrls: ['./anulacion-devoluciones.component.scss'],
  imports: [
    RouterLink,
    IonBadge,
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
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonText,
    IonTitle,
    IonToolbar,
  ],
})
export class AnulacionDevolucionesComponent {
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly alerts = inject(AlertController);

  returns: ReturnEntry[] = [];
  filter: 'active' | 'annulled' | 'all' = 'active';
  loading = false;
  hasLoaded = false;
  errorMessage = '';
  noticeMessage = '';
  readonly returnStatusLabel = returnStatusLabel;

  get username(): string {
    return this.session.getUsername() ?? '';
  }

  ionViewWillEnter(): void {
    this.loadReturns();
  }

  loadReturns(): void {
    if (this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    this.noticeMessage = '';
    const status = this.filter === 'all' ? undefined : this.filter === 'active' ? 1 : 0;
    this.api.getReturns(status).subscribe({
      next: (returns) => {
        this.returns = returns;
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

  changeFilter(value: string | number | null | undefined): void {
    if (value !== 'active' && value !== 'annulled' && value !== 'all') return;
    if (this.filter === value) return;
    this.filter = value;
    this.loadReturns();
  }

  refresh(event: CustomEvent): void {
    this.errorMessage = '';
    const status = this.filter === 'all' ? undefined : this.filter === 'active' ? 1 : 0;
    this.api.getReturns(status).subscribe({
      next: (returns) => {
        this.returns = returns;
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

  async confirmCancel(item: ReturnEntry): Promise<void> {
    if (item.estado !== 1 || item.codd === null) return;
    const alert = await this.alerts.create({
      header: 'Anular devolución',
      message: `¿Confirmas anular la devolución ${item.codd}? Sus ejemplares volverán a quedar pendientes de devolución.`,
      buttons: [
        { text: 'Conservar', role: 'cancel' },
        { text: 'Anular', role: 'confirm' },
      ],
    });
    await alert.present();
    const result = await alert.onDidDismiss();
    if (result.role !== 'confirm') return;

    this.loading = true;
    this.errorMessage = '';
    this.noticeMessage = '';
    this.api.cancelReturn(item.codd).subscribe({
      next: () => {
        this.loading = false;
        this.loadReturns();
        this.noticeMessage = `La devolución ${item.codd} fue anulada.`;
      },
      error: (error: unknown) => {
        this.loading = false;
        this.errorMessage = getApiErrorMessage(error);
      },
    });
  }

  borrowerName(item: ReturnEntry): string {
    const person = item.mprestamo?.ci?.persona;
    const fullName = [person?.nombre, person?.ap, person?.am]
      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
      .join(' ')
      .trim();
    return fullName || 'No disponible';
  }

  formatDate(value: string | null): string {
    if (!value) return 'No disponible';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return 'No disponible';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
  }

  logout(): void {
    this.session.clear();
    void this.router.navigateByUrl('/home', { replaceUrl: true });
  }
}