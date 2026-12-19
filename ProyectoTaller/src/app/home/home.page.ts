import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton, IonContent, IonHeader, IonInput, IonItem, IonText, IonTitle, IonToolbar } from '@ionic/angular';

import { ApiClient, getApiErrorMessage } from '../core/api.client';
import { SessionStore } from '../core/session.store';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [ReactiveFormsModule, IonButton, IonContent, IonHeader, IonInput, IonItem, IonText, IonTitle, IonToolbar],
})
export class HomePage {
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly loginForm = new FormGroup({
    login: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  passwordVisible = false;
  loading = false;
  errorMessage = '';
  notice = '';

  constructor() {
    const hasSession = this.session.hasValidSession();
    if (hasSession) {
      void this.router.navigateByUrl('/prestamos', { replaceUrl: true });
    } else if (this.route.snapshot.queryParamMap.has('sessionExpired') || this.session.hadInvalidatedSession()) {
      this.notice = 'Tu sesión terminó. Inicia sesión nuevamente.';
    }
  }

  async submitLogin(): Promise<void> {
    if (this.loading) return;
    this.errorMessage = '';
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    const { login, password } = this.loginForm.getRawValue();
    try {
      await this.api.login(login.trim(), password);
      await this.router.navigateByUrl('/prestamos', { replaceUrl: true });
    } catch (error: unknown) {
      this.errorMessage = getApiErrorMessage(error);
    } finally {
      this.loading = false;
    }
  }
}
