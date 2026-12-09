import { CourseArtComponent, courseArtwork } from './course-art.component';
import { Api } from '../core/api.service';
import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../core/theme.service';

@Component({
  standalone: true,
  imports: [RouterLink, CourseArtComponent],
  template: `
    <div class="landing">
      <header><a class="wordmark" routerLink="/"><i aria-hidden="true">◧</i> EduMentor</a><nav><a href="#how">How it works</a><a href="#faq">FAQ</a>
        <button type="button" class="secondary" (click)="theme.toggle()" [attr.aria-label]="theme.dark() ? 'Switch to light mode' : 'Switch to dark mode'"><span aria-hidden="true">{{ theme.dark() ? '☀' : '☾' }}</span></button>
        <a routerLink="/login">Sign in</a></nav></header>
      <section class="landing-hero">
        <div class="landing-copy">
          <h1>Learn to code.<br><em>Make it click.</em></h1>
          <p>Learn Java, data structures and databases through short lessons and hands-on practice.</p>
          <div class="row">
            <a class="btn" routerLink="/courses">Explore courses</a>
          </div>
        </div>
        <div class="landing-pyramid"><app-course-art class="inline-art" artwork="pyramid" /></div>
        <article class="landing-preview" id="sample-lesson">
          <header><small>Inside a course</small><span>Java</span></header>
          <h2>Your first variable</h2>
          <div class="preview-steps" role="group" aria-label="Sample lesson sections">
            @for (step of steps; track step) {
              <button type="button" [attr.aria-pressed]="previewStep === step" (click)="previewStep = step">{{ step }}</button>
            }
          </div>
          <div class="preview-content">
            @switch (previewStep) {
              @case ('Lesson') {
                <p>A variable stores a value you can use again.</p>
                <pre><code><span>String</span> name = <em>"Neha"</em>;
System.out.println(name);</code></pre>
              }
              @case ('Practice') {
                <p>What does this line print?</p>
                <pre><code><span>int</span> score = 7;
System.out.println(score);</code></pre>
                <div class="row preview-answers">
                  @for (option of answers; track option) {
                    <button type="button" [attr.aria-pressed]="answer === option" (click)="answer = option">{{ option }}</button>
                  }
                </div>
                @if (answer) { <p role="status">{{ answer === '7' ? 'Correct. It prints the value stored in score.' : 'Try again. Look at the value assigned to score.' }}</p> }
              }
              @case ('Review') {
                <p>Java variable declarations name a type and a variable. An initializer gives that variable its first value.</p>
                <a routerLink="/courses">Find more Java lessons →</a>
              }
            }
          </div>
          <footer><span>Java Programming</span><span>Course preview</span></footer>
        </article>
      </section>
      @if (featured.length) { <section #track class="course-showcase" [style.--count]="featured.length" aria-labelledby="featured-title">
        <div class="showcase-stage">
          <h2 id="featured-title">Explore courses</h2>
          <div class="showcase-deck">
            @for (c of featured; track c.id; let i = $index) {
              <a class="studio-course" [class.current]="i === active" [class.nearby]="Math.abs(i - position) < 1"
                 [style.--offset]="i - position" [routerLink]="['/courses',c.id]">
                <div class="studio-art" [attr.data-pattern]="i"><app-course-art class="inline-art" [artwork]="artFor(c.title)" /></div>
                <div class="studio-course-body"><small>{{ c.instructor }}</small><h3>{{ c.title }}</h3><p>{{ c.description }}</p></div>
              </a>
            }
          </div>
          <div class="showcase-controls">
            <span>{{ active + 1 }} / {{ featured.length }}</span>
            @for (c of featured; track c.id; let i = $index) {
              <button type="button" [attr.aria-label]="'Show ' + c.title" [attr.aria-current]="i === active ? 'true' : null" (click)="goToCourse(i)"></button>
            }
          </div>
          <a routerLink="/courses">Browse catalogue →</a>
        </div>
      </section> }
      <section id="how"><h2>How it works</h2><div class="grid">
        <article class="card"><h3>Structured courses</h3><p>Work through modules, open lesson resources, and track completion.</p></article>
        <article class="card"><h3>Performance analysis</h3><p>Compare assessment scores over time and see where you need more practice.</p></article>
        <article class="card"><h3>Instructor tools</h3><p>Organize lessons, publish quizzes, and review progress across your enrolled students.</p></article>
      </div></section>
      <section id="faq"><h2>Frequently asked questions</h2>
        <details class="card"><summary>How do I create an account?</summary><p>Open the sign-in page and select Register.</p></details>
        <details class="card"><summary>How is my performance estimate calculated?</summary><p>The estimate uses up to five recent assessment scores and gives newer scores more weight. It requires at least three completed assessments.</p></details>
        <details class="card"><summary>When is the AI tutor available?</summary><p>The tutor uses the provider configured on the server. The application shows its configuration status.</p></details>
      </section>
      <footer><strong>EduMentor AI</strong><a routerLink="/login">Sign in to your workspace</a></footer>
    </div>
  `
})
export class LandingComponent {
  readonly artFor = courseArtwork;
  readonly steps = ['Lesson', 'Practice', 'Review'];
  readonly answers = ['score', '7', 'int'];
  previewStep = 'Lesson';
  answer = '';
  @ViewChild('track') track?: ElementRef<HTMLElement>;
  readonly Math = Math;
  position = 0;
  get active() { return Math.round(this.position); }
  featured: {id:number; title:string; instructor:string; description:string}[] = [];
  @HostListener('window:scroll')
  @HostListener('window:resize')
  updatePosition() {
    const track = this.track?.nativeElement;
    if (!track) return;
    const bounds = track.getBoundingClientRect();
    const travel = bounds.height - track.firstElementChild!.getBoundingClientRect().height;
    this.position = travel > 0 ? Math.min(1, Math.max(0, -bounds.top / travel)) * (this.featured.length - 1) : 0;
  }
  goToCourse(index: number) {
    const track = this.track?.nativeElement;
    if (!track || this.featured.length < 2) return;
    const bounds = track.getBoundingClientRect();
    const travel = bounds.height - track.firstElementChild!.getBoundingClientRect().height;
    window.scrollTo({top:scrollY + bounds.top + index * travel / (this.featured.length - 1), behavior:'smooth'});
  }
  constructor(api: Api, public theme: ThemeService) {
    api.get('/courses').subscribe({next: rows => this.featured = [...rows.slice(0,2), rows.find((course: {title:string}) => /mysql/i.test(course.title)) ?? rows[2]].filter(Boolean), error: () => this.featured = []});
  }
}
