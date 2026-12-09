import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="card" style="max-width:440px;margin:50px auto">
      <div class="row" style="justify-content:space-between">
        <a class="wordmark" routerLink="/">EduMentor AI</a>
        <a routerLink="/">← Back to home</a>
      </div>
      <h2>{{ mode === 'login' ? 'Login' : 'Create student account' }}</h2>
      @if (mode === 'register') {
        <input placeholder="Full name" [(ngModel)]="f.name" />
        <p class="muted">Use your email to sign in after registration.</p>
      }
      <input placeholder="Email" type="email" [(ngModel)]="f.email" />
      <input placeholder="Password" aria-label="Password" [type]="show ? 'text' : 'password'" [(ngModel)]="f.password" (keyup.enter)="submit()" />
      <label class="row muted"><input type="checkbox" [(ngModel)]="show" style="width:auto;margin:0" /> Show password</label>
      @if (error) { <div class="err">{{ error }}</div> }
      <div class="row">
        <button (click)="submit()">{{ mode === 'login' ? 'Login' : 'Register' }}</button>
        <button class="secondary" (click)="mode = mode === 'login' ? 'register' : 'login'">{{ mode === 'login' ? 'Need an account?' : 'Have an account?' }}</button>
      </div>
      @if (mode === 'login' && demoEnabled) {
        <p class="muted" style="margin-top:16px">Demo accounts - click to fill:</p>
        <div class="row">
          <button class="secondary" (click)="fill('student@learnai.com','Student@123')">Student</button>
          <button class="secondary" (click)="fill('instructor@learnai.com','Instructor@123')">Instructor</button>
          <button class="secondary" (click)="fill('admin@learnai.com','Admin@123')">Admin</button>
        </div>
      }
    </div>`
})
export class LoginComponent {
  mode = 'login'; show = false;
  f = { name: '', email: '', password: '' };
  error = '';
  demoEnabled = false;
  constructor(private auth: AuthService, private router: Router, api: Api) {
    api.get<{demoEnabled: boolean}>('/auth/version').subscribe({
      next: info => this.demoEnabled = info.demoEnabled === true,
      error: () => this.demoEnabled = false
    });
  }
  fill(email: string, password: string) { this.f.email = email; this.f.password = password; this.error = ''; }
  submit() {
    this.error = '';
    if (this.mode === 'register' && !this.f.name.trim()) {
      this.error = 'Enter your full name.';
      return;
    }
    const obs = this.mode === 'login' ? this.auth.login(this.f.email, this.f.password) : this.auth.register(this.f);
    obs.subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: e => this.error = e?.error?.error || 'Cannot reach the EduMentor AI server. Try again when it is running.'
    });
  }
}
