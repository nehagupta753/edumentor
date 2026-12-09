import { CourseArtComponent, courseArtwork } from './course-art.component';
import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../core/api.service';
import { AuthService } from '../core/auth.service';

interface Progress { courseId: number; title: string; completed: number; total: number; percent: number }
interface ContinueLearning {
  courseId: number;
  courseTitle: string;
  lessonId: number;
  lessonTitle: string;
  resume: boolean;
}

@Component({
  standalone: true, selector: 'app-learning-overview', imports: [RouterLink, CourseArtComponent],
  template: `
    <p class="studio-date">{{ date }}</p>
    <h1>{{ library ? 'My courses' : (featured ? 'Welcome back, ' : 'Welcome, ') + firstName + '.' }}</h1>
    @if (library) { <p class="studio-intro">Your enrolled courses and lesson progress.</p> }
    <div class="studio-grid"><section>
      @if (featured; as activity) {
        <article class="studio-feature student-feature">
          <app-course-art [artwork]="artFor(activity.courseTitle)" />
          <div class="studio-feature-copy"><small>Continue learning</small>
            <h2>{{ activity.courseTitle }}</h2>
            <p>{{ activity.resume ? 'Last studied' : 'Up next' }} · {{ activity.lessonTitle }}</p>
            <a class="btn" [routerLink]="['/lessons',activity.lessonId]">{{ activity.resume ? 'Resume lesson' : 'Start next lesson' }} →</a>
          </div>
        </article>
      }
      <div class="studio-heading"><h2>{{ library ? 'Enrolled courses' : 'My courses' }}</h2>
        @if (library || (!loading && !courses.length)) { <a routerLink="/courses">Browse catalogue →</a> }
        @else { <a routerLink="/my-courses">View all courses →</a> }
      </div>
      <div class="studio-cards">@for (p of (library ? courses : courses.slice(0,3)); track p.courseId; let i = $index) {
        <a class="studio-course" [routerLink]="['/courses',p.courseId]">
          <div class="studio-art" [attr.data-pattern]="i % 3"><app-course-art class="inline-art" [artwork]="artFor(p.title)" /></div>
          <div class="studio-course-body"><small>{{ p.percent === 100 ? 'Completed' : p.completed ? 'In progress' : 'Enrolled' }}</small>
            <h3>{{ p.title }}</h3><progress max="100" [value]="p.percent" aria-label="Lesson completion"></progress>
            <div>{{ p.completed }}/{{ p.total }} lessons <span>{{ p.percent }}%</span></div></div></a>
      } @empty { <p>{{ error || (loading ? 'Loading courses…' : 'Your enrolled courses will appear here.') }}</p> }</div>
    </section><aside>
      <article class="studio-panel weekly-activity"><small>Study insights</small><h3>Weekly activity</h3>
        @if (week) { <p><strong>{{ xp }}</strong> XP earned</p>
        <div class="studio-chart">@for (value of week; track $index) {
          <div [style.--day]="$index" [attr.title]="days[$index] + ': ' + value + ' XP'"><i [class.has-activity]="value > 0" [style.height.px]="2 + value / peak * 56"></i><span>{{ days[$index] }}</span></div>
        }</div> } @else { <p>{{ activityStatus }}</p> }
      </article>
      <article class="studio-panel tutor-panel"><h3>AI study tutor</h3><p>Work through a tricky concept or test what you remember.</p><a class="btn secondary" routerLink="/tutor">Open tutor</a></article>
    </aside></div>`
})
export class LearningOverview implements OnInit {
  private api = inject(Api);
  library = inject(ActivatedRoute).snapshot.data['library'] === true;
  firstName = inject(AuthService).user()?.name.trim().split(/\s+/)[0] || 'learner';
  date = new Date().toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
  readonly artFor = courseArtwork;
  days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  courses: Progress[] = [];
  featured?: ContinueLearning;
  week?: number[];
  xp = 0; peak = 1; loading = true; error = ''; activityStatus = 'Loading activity…';
  ngOnInit() {
    if (!this.library) {
      this.api.get<ContinueLearning | null>('/me/continue-learning').subscribe({
        next: activity => this.featured = activity ?? undefined,
        error: () => this.featured = undefined
      });
    }
    this.api.get<number[]>('/me/weekly-xp').subscribe({
      next: values => { this.week = values; this.peak = Math.max(1,...values); this.xp = values.reduce((a,b) => a+b,0); },
      error: () => this.activityStatus = 'Activity could not be loaded.'
    });
    this.api.get<Progress[]>('/me/progress').subscribe({
      next: rows => {
        this.courses = rows; this.loading = false;
      }, error: () => { this.loading = false; this.error = 'Course progress could not be loaded.'; }
    });
  }
}
