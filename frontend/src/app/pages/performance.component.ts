import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api.service';

interface Report {
  average: number | null;
  estimate: number | null;
  estimateSample: number;
  topics: {lessonId: number; name: string; answered: number; percent: number; status: string}[];
  history: {id: number; quizId: number; title: string; date: string; percent: number; durationSeconds: number | null; change: number | null}[];
}

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <h1>Assessment performance</h1>
    <p class="muted">Review your scores, lesson accuracy and improvement between attempts.</p>
    @if (report(); as data) {
      <div class="grid">
        <div class="card stat"><b>{{ data.average === null ? '—' : data.average + '%' }}</b>Average score</div>
        <div class="card stat"><b>{{ data.history.length }}</b>Completed attempts</div>
        <div class="card stat"><b>{{ data.estimate === null ? '—' : data.estimate + '%' }}</b>Estimated score
          <p class="muted">{{ data.estimate === null ? 'Requires three attempts' : 'Weighted across ' + data.estimateSample + ' recent attempts' }}</p></div>
      </div>
      <section class="card">
        <h2>Topic accuracy</h2>
        @for (topic of data.topics; track topic.lessonId + ':' + topic.name) {
          <article class="analysis-topic">
            <a [routerLink]="['/lessons', topic.lessonId]">{{ topic.name }}</a>
            <span>{{ topic.status }} · {{ topic.answered }} answered</span>
            @if (topic.answered > 0) { <progress [value]="topic.percent" max="100" [attr.aria-label]="topic.name + ' accuracy'"></progress><span>{{ topic.percent }}%</span> }
          </article>
        } @empty { <p>Complete an assessment to start collecting answer-level evidence.</p> }
      </section>
      <section class="card">
        <h2>Assessment history</h2>
        <div class="row">
          <label>Period
            <select (change)="period.set(+$any($event.target).value)">
              <option value="0">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option>
            </select>
          </label>
          <button class="secondary" (click)="downloadHistory()" [disabled]="!history().length">Download CSV</button>
        </div>
        @for (attempt of history(); track attempt.id) {
          <article class="analysis-topic">
            <a [routerLink]="['/quiz', attempt.quizId]">{{ attempt.title }}</a>
            <time>{{ attempt.date | date:'mediumDate' }}</time>
            <progress [value]="attempt.percent" max="100" [attr.aria-label]="attempt.title + ' score'"></progress>
            <strong>{{ attempt.percent }}%</strong>
            @if (attempt.change !== null) { <span>{{ attempt.change > 0 ? '+' : '' }}{{ attempt.change }} pts</span> }
          </article>
        } @empty { <p>No completed assessments in this period. <a routerLink="/quizzes">Browse your assessments</a></p> }
      </section>
    } @else if (error()) { <p role="alert">{{ error() }}</p> }
    @else { <p role="status">Loading assessment data…</p> }
  `
})
export class PerformanceComponent {
  readonly report = signal<Report | null>(null);
  readonly error = signal('');
  readonly period = signal(0);
  history() {
    const days = this.period();
    const after = Date.now() - days * 86_400_000;
    return (this.report()?.history || []).filter(row => !days || new Date(row.date).getTime() >= after);
  }
  downloadHistory() {
    const rows = this.history().map(row => [
      row.date, row.title, row.percent, row.change ?? '', row.durationSeconds ?? ''
    ]);
    const csv = [['Date', 'Assessment', 'Score (%)', 'Change (points)', 'Elapsed seconds'], ...rows]
      .map(row => row.map(value => {
        let field = String(value);
        if (typeof value === 'string' && /^[\s]*[=+@-]/.test(field)) field = "'" + field;
        return '"' + field.replace(/"/g, '""') + '"';
      }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assessment-history.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  constructor() {
    const api = inject(Api);
    api.get<Report>('/me/assessment-analysis').subscribe({
      next: data => this.report.set(data),
      error: response => this.error.set(api.msg(response))
    });
  }
}
