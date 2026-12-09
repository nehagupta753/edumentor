import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { Api } from './core/api.service';
import { APP_VERSION } from './core/version';
import { ThemeService } from './core/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (notice()) { <div class="versionbar">{{ notice() }}</div> }
    @if (auth.user(); as u) {
      <header class="studio-nav">
        <a class="wordmark" routerLink="/dashboard"><i aria-hidden="true">◧</i> EduMentor</a>
        <nav aria-label="Main navigation">
          <a routerLink="/dashboard" routerLinkActive="active">Dashboard</a>
          @if (u.role === 'STUDENT') { <a routerLink="/my-courses" routerLinkActive="active">My courses</a> }
          @else { <a routerLink="/courses" routerLinkActive="active">Courses</a> }
          <a routerLink="/code" routerLinkActive="active">Code Practice</a>
          @if (u.role === 'STUDENT') {
            <a routerLink="/quizzes" routerLinkActive="active">Assessments</a>
            <a routerLink="/performance" routerLinkActive="active">Performance</a>
          }
          @if (u.role !== 'INSTRUCTOR') { <a routerLink="/leaderboard" routerLinkActive="active">Leaderboard</a> }
          <a routerLink="/tutor" routerLinkActive="active">AI tutor</a>
          @if (u.role === 'ADMIN') { <a routerLink="/admin" routerLinkActive="active">Administration</a> }
        </nav>
        <div class="studio-account-actions">
          <details #menu class="studio-account">
            <summary><span>{{ u.name }}</span> <b>{{ initials(u.name) }}</b></summary>
            <div (click)="menu.open = false">
              <a routerLink="/courses">Course catalogue</a>
              <button type="button" class="secondary" (click)="theme.toggle()">{{ theme.dark() ? 'Light mode' : 'Dark mode' }}</button>
            </div>
          </details>
          <button type="button" class="secondary studio-sign-out" (click)="auth.logout()">Sign out</button>
        </div>
      </header>
      <main class="main"><div class="container"><router-outlet /></div></main>
    } @else {
      <div class="auth-bg"><div class="container"><router-outlet /></div></div>
    }`
})
export class AppComponent {

  notice = signal('');
  constructor(public auth: AuthService, api: Api, public theme: ThemeService) {
    api.get('/auth/version').subscribe({
      next: v => { if (v.version !== APP_VERSION) this.notice.set(`âš  This page is version ${APP_VERSION} but the backend is version ${v.version}. Stop both, then start the backend and the frontend from the SAME latest folder (run start-all.bat) and press Ctrl+F5.`); },
      error: e => this.notice.set(e.status === 0
        ? 'âš  Cannot reach the EduMentor AI server. Check that it is running, then reload this page.'
        : 'âš  The backend is older than this page. Stop it and start the latest backend (run start-all.bat), then press Ctrl+F5.') });
  }
  initials(name: string) { return (name || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase(); }
}
