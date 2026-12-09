import { forkJoin } from 'rxjs';
import { DatePipe } from '@angular/common';
import { LearningOverview } from './learning-overview.component';
import { CourseArtComponent } from './course-art.component';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api.service';
import { AuthService } from '../core/auth.service';

interface CourseQuiz {
  quizId: number; title: string; courseId: number; status: string; locked: boolean; passPercent: number; xpEarned: number | null;
}

interface TaskCourse {
  courseId: number; title: string; completed: number; total: number;
  modules: {id:number; title:string; completed:number; total:number}[];
  quizzes: CourseQuiz[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, FormsModule, LearningOverview, DatePipe, CourseArtComponent],
  template: `
    @if (me) {
      @if (me.user.role === 'STUDENT') {
        <app-learning-overview />
        <section class="workspace-tools" aria-label="Practice and assessments">
          <a routerLink="/code"><small>Java lab</small><h3>Code Practice ↗</h3><span>Solve problems, run tests and review submissions.</span></a>
          <a routerLink="/quizzes"><small>Assessments</small><h3>My quizzes ↗</h3><span>Take a quiz or review an earlier attempt.</span></a>
          <a routerLink="/performance"><small>Progress</small><h3>Performance report ↗</h3><span>Explore scores and topics to practise next.</span></a>
        </section>
        <section class="card"><h3>Course tasks and rewards</h3>
          @if (taskStatus) { <p role="status">{{ taskStatus }}</p> }
          @for (course of taskCourses; track course.courseId) {
            <details class="achievement">
              <summary><strong>{{ course.title }}</strong>
                <span>{{ modulesDone(course) }}/{{ course.modules.length }} modules · {{ course.completed }}/{{ course.total }} lessons</span>
              </summary>
              @for (module of course.modules; track module.id) {
                <h4>{{ module.title }}</h4><p>{{ module.completed }}/{{ module.total }} lessons complete</p>
              }
              <p><a [routerLink]="['/courses', course.courseId]">Open course and lesson exercises →</a></p>
              <h4>Graded quizzes</h4>
              @for (q of course.quizzes; track q.quizId) {
                <p><strong>{{ q.title }}</strong> · {{ q.status }}
                  @if (q.xpEarned != null) { · {{ q.xpEarned }} XP earned }
                  @else { · {{ q.passPercent }}% to pass @if (reward('QUIZ_PASSED'); as rule) { · {{ rule.xp }} XP on first pass } }
                  @if (!q.locked) { · <a [routerLink]="['/quiz', q.quizId]">Open quiz</a> }
                </p>
              } @empty { <p>No published quizzes.</p> }
            </details>
          } @empty { @if (!taskStatus) { <p><a routerLink="/courses">Browse courses to enroll.</a></p> } }
          <h4>How to earn XP</h4>
          <ul>@for (r of rewards; track r.code) { <li>{{ r.description }} · {{ r.xp }} XP</li> }</ul>
          <p>Module progress is based on completed lessons. Badge requirements and earned dates are listed below.</p>
        </section>
        <h2>Your learning record</h2>
        <div class="grid learning-record-grid">
          <div class="card stat"><b>{{ me.totalXp }}</b>Total XP</div>
          <div class="card stat"><b>{{ me.globalRank ? '#' + me.globalRank : 'Unranked' }}</b>Global rank</div>
          <div class="card stat"><b>{{ me.streakDays }}</b>Day streak</div>
        </div>
        <div>
          <div class="card"><h3>Performance</h3>
            <p><a routerLink="/performance">View assessment report</a></p>
            @if (perf?.modules?.length) { <p class="muted">Quiz average by module</p> }
            @for (m of perf?.modules; track m.name) {
              <div style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><span>{{ m.name }}</span><b [style.color]="m.percent < 60 ? '#dc2626' : '#16a34a'">{{ m.percent }}%</b></div>
                <div class="bar"><div [style.width.%]="m.percent" [style.background]="m.percent < 60 ? '#dc2626' : '#16a34a'"></div></div></div>
            }
            @if (perf?.codeTopics?.length) { <p class="muted">Coding practice by topic</p> }
            @for (c of perf?.codeTopics; track c.topic) { <div class="row" style="justify-content:space-between"><span>{{ c.topic }}</span><span>{{ c.passed }} passed / {{ c.attempts }} attempts</span></div> }
            @if (!perf?.modules?.length && !perf?.codeTopics?.length) { <span class="muted">Take a quiz or solve a coding problem to see your performance here.</span> }
          </div>
        </div>

        <div class="two">
          <div class="card"><h3>Leaderboard (top 5)</h3>
            <table>@for (r of top; track r.studentId) { <tr [style.font-weight]="r.studentId === me.user.id ? 700 : 400"><td>#{{ r.rank }}</td><td>{{ r.name }}</td><td>{{ r.xp }} XP</td></tr> }</table>
            @if (!top.length) { <span class="muted">No XP earned yet - be the first!</span> }
            <p><a routerLink="/leaderboard">Full leaderboard →</a></p>
          </div>
          <div class="card"><h3>Recent activity</h3>
            @for (e of history; track $index) { <div class="row" style="justify-content:space-between"><span>{{ label(e.type) }}</span><b class="okc">+{{ e.xp }} XP</b></div> }
            @if (!history.length) { <span class="muted">Complete a lesson, quiz or coding problem to earn XP.</span> }
          </div>
        </div>

        <section class="card achievements"><h3>Badges</h3>
          @if (badgeStatus) { <p role="status">{{ badgeStatus }}</p> }
          <div class="achievement-grid">
            @for (b of badges; track b.code) {
              <details class="achievement" [class.earned]="b.earned">
                <summary><strong>{{ b.name }}</strong><span>{{ b.earned ? 'Earned' : 'Locked' }}</span></summary>
                <p>{{ b.description }}</p>
                @if (b.earned) {
                  @if (b.awardedAt) { <p>Earned on {{ b.awardedAt | date:'mediumDate' }}</p> }
                } @else {
                  @if (b.completedLessons != null) {
                    <p>{{ b.completedLessons }} of {{ b.code === 'FIRST_LESSON' ? 1 : 10 }} lessons completed</p>
                    <progress [value]="b.completedLessons" [max]="b.code === 'FIRST_LESSON' ? 1 : 10" aria-label="Lessons completed"></progress>
                    <p>Open a lesson and select <b>Mark complete</b>, or watch at least 90% of its video.</p>
                  }
                  @if (b.code === 'CONSISTENT_LEARNER') { <p>Current streak: {{ me.streakDays }} of 7 days. Earn XP on consecutive days.</p> }
                  @if (b.code === 'COURSE_MASTER') { <p>Complete every lesson in one enrolled course.</p> }
                  @if (b.minXp != null) { <p>XP toward this badge: {{ me.totalXp }} / {{ b.minXp }}</p> }
                  <a routerLink="/my-courses">Open my courses →</a>
                }
              </details>
            }
          </div>
          @if (badgeFailed) { <button class="secondary" (click)="loadBadges()">Retry</button> }
        </section>
        <div class="card"><div class="row" style="justify-content:space-between">
          <h3>Your personal study plan</h3>
          <div class="row"><label class="muted">Explanation level</label>
            <select [ngModel]="me.user.level" (ngModelChange)="setLevel($event)" style="width:auto;margin:0"><option>BEGINNER</option><option>INTERMEDIATE</option><option>ADVANCED</option></select></div></div>
          <p class="muted">Choose how much detail you want in explanations and practice questions.</p>
          @if (plan) {
            <p><b>{{ plan.headline }}</b></p>
            <p class="muted">{{ plan.stats }}</p>
            <div class="two">
              <div>@if (plan.strengths.length) { <h4>Strengths</h4><ul>@for (s of plan.strengths; track $index) { <li>{{ s }}</li> }</ul> }
                @if (plan.focus.length) { <h4>Focus on</h4><ul>@for (s of plan.focus; track $index) { <li>{{ s }}</li> }</ul> }</div>
              <div><h4>Next steps</h4><ol>@for (s of plan.steps; track $index) { <li style="margin-bottom:6px"><a [routerLink]="s.link">{{ s.text }}</a></li> }</ol></div>
            </div>
          }
          <div class="row"><button class="secondary" (click)="loadCoach()" [disabled]="coachBusy">{{ coachBusy ? 'Asking the AI…' : 'Add AI coaching tips (optional)' }}</button></div>
          @if (coach) { <pre style="white-space:pre-wrap">{{ coach }}</pre> }
          @if (coachErr) { <div class="muted">The AI coach is not available right now ({{ coachErr }}). Your plan above does not need it.</div> }
        </div>
      } @else if (me.user.role === 'ADMIN') {
        <section class="admin-board">
          <header class="admin-board-header">
            <div class="staff-study-art"><app-course-art class="inline-art" artwork="network" /></div>
            <div><h1>Platform administration</h1><p>Review course submissions and manage access across EduMentor.</p></div>
          </header>
          @if (adminStats) {
            <dl class="admin-metrics">
              <div><dt>Accounts</dt><dd>{{ adminStats.users }}</dd></div>
              <div><dt>Students</dt><dd>{{ adminStats.students }}</dd></div>
              <div><dt>Instructors</dt><dd>{{ adminStats.instructors }}</dd></div>
              <div><dt>Courses</dt><dd>{{ adminStats.courses }}</dd></div>
              <div><dt><a routerLink="/dashboard" fragment="course-approvals" (click)="approvalQueue.scrollIntoView()">Courses awaiting approval</a></dt><dd>{{ coursesLoaded ? pendingCourses.length : adminStats.pendingCourses }}</dd></div>
            </dl>
          } @else { <p role="status">{{ statsStatus }}</p> }
          <div class="admin-board-grid">
            <section class="card admin-queue" id="course-approvals" #approvalQueue>
              <h2>Instructor course approvals</h2>
              <p>Review submitted courses here. Students can access a course after an admin approves it and it is published.</p>
              @for (c of pendingCourses; track c.id) {
                <article>
                  <div><h3><a [routerLink]="['/courses', c.id]">{{ c.title }}</a></h3><p>{{ c.instructor }}</p></div>
                  <div class="row">
                    <button type="button" (click)="reviewCourse(c.id, 'APPROVED')" [disabled]="reviewsInFlight.has(c.id)">Approve</button>
                    <button type="button" class="secondary" (click)="reviewCourse(c.id, 'REJECTED')" [disabled]="reviewsInFlight.has(c.id)">Reject</button>
                  </div>
                </article>
              } @empty { <p>{{ coursesLoaded ? 'No courses are awaiting review.' : courseStatus }}</p> }
              @if (reviewMessage) { <p role="status">{{ reviewMessage }}</p> }
              <a routerLink="/courses">Open course catalogue →</a>
            </section>
            <section class="card admin-toolbox"><h2>Administration tools</h2>
              @for (tool of adminTools; track tool.id) {
                <a routerLink="/admin" [fragment]="tool.id"><strong>{{ tool.title }}</strong><span>{{ tool.description }}</span></a>
              }
            </section>
          </div>
        </section>
      } @else {
        <section class="teaching-board">
          <header class="teaching-heading">
            <div class="staff-study-art"><app-course-art class="inline-art" artwork="layers" /></div>
            <div><h1>Teaching workspace</h1><p>{{ me.user.name }} · Manage curriculum and follow student progress.</p></div>
            <a class="btn" routerLink="/courses" [queryParams]="{create: true}">Create course</a>
          </header>
          <div class="teaching-grid">
            <section class="card teaching-courses">
              <header><h2>Assigned courses</h2>
                @if (coursesLoaded) { <p>{{ courses.length }} assigned · {{ publishedCourses }} published</p> }
              </header>
              @for (c of courses; track c.id) {
                <article>
                  <div><h3>{{ c.title }}</h3><span class="teaching-status">{{ publicationLabels[c.publication] || c.publication }}</span></div>
                  <div class="row">
                    <a class="btn secondary" [routerLink]="['/courses', c.id]">Edit curriculum</a>
                    <a [routerLink]="['/courses', c.id]" [queryParams]="{analytics: true}">Student analytics →</a>
                  </div>
                </article>
              } @empty { <p>{{ courseStatus }}</p> }
            </section>
            <aside class="teaching-tools">
              <h2>Teaching tools</h2>
              <a routerLink="/code"><strong>Coding lab</strong><span>Create practice problems and run sample tests.</span></a>
              <a routerLink="/tutor"><strong>AI tutor and materials</strong><span>Share PDF resources with your courses.</span></a>
              <a routerLink="/courses"><strong>Course catalogue</strong><span>Manage publication and browse courses.</span></a>
            </aside>
          </div>
        </section>
      }
    }`
})
export class DashboardComponent implements OnInit {
  readonly publicationLabels: Record<string, string> = {
    DRAFT: 'Draft', PENDING: 'Awaiting review', APPROVED: 'Ready to publish', PUBLISHED: 'Published', REJECTED: 'Needs revision'
  };
  get pendingCourses() { return this.courses.filter(course => course.publication === 'PENDING'); }
  reviewsInFlight = new Set<number>();
  reviewMessage = '';
  reviewCourse(id: number, publication: 'APPROVED' | 'REJECTED') {
    if (this.reviewsInFlight.has(id)) return;
    this.reviewsInFlight.add(id);
    this.reviewMessage = '';
    this.api.patch('/courses/' + id + '/publication', { publication }).subscribe({
      next: updated => {
        this.courses = this.courses.map(course => course.id === updated.id ? updated : course);
        this.reviewsInFlight.delete(id);
        this.reviewMessage = updated.title + (publication === 'APPROVED' ? ' approved.' : ' returned for revision.');
      },
      error: e => {
        this.reviewsInFlight.delete(id);
        this.reviewMessage = this.api.msg(e);
      }
    });
  }
  courseStatus = 'Loading courses…';
  statsStatus = 'Loading overview…';
  readonly adminTools = [
    {id:'accounts', title:'Accounts', description:'Add students and instructors or change account access.'},
    {id:'assignments', title:'Course assignments', description:'View or change the instructor responsible for each course.'},
    {id:'providers', title:'AI and videos', description:'Configure the tutor provider and lesson videos.'},
    {id:'rewards', title:'XP and badges', description:'Manage scoring rules, review activity and edit badges.'}
  ];
  me: any; perf: any; top: any[] = []; history: any[] = []; badges: any[] = []; courses: any[] = [];
  plan: any; coach = ''; coachErr = ''; coachBusy = false;
  adminStats: any;
  coursesLoaded = false;
  get publishedCourses() { return this.courses.filter(c => c.publication === 'PUBLISHED').length; }
  constructor(private api: Api, public auth: AuthService) {}
  ngOnInit() {
    this.api.get('/me').subscribe(m => {
      this.me = m;
      if (m.user.role !== 'STUDENT') this.api.get('/me/courses').subscribe({
        next: c => { this.courses = c; this.coursesLoaded = true; this.courseStatus = 'No courses yet.'; },
        error: () => this.courseStatus = 'Courses could not be loaded.'
      });
      if (m.user.role === 'ADMIN') this.api.get('/admin/stats').subscribe({ next: s => this.adminStats = s, error: () => this.statsStatus = 'Overview could not be loaded.' });
      if (m.user.role === 'STUDENT') {

        forkJoin({
          courses: this.api.get<TaskCourse[]>('/me/progress'),
          quizzes: this.api.get<CourseQuiz[]>('/me/quizzes'),
          rewards: this.api.get<typeof this.rewards>('/me/xp-rules')
        }).subscribe({
          next: ({courses, quizzes, rewards}) => {
            this.taskCourses = courses.map(course => ({
              ...course, quizzes: quizzes.filter(q => q.courseId === course.courseId)
            }));
            this.rewards = rewards;
            this.taskStatus = '';
          },
          error: () => this.taskStatus = 'Course tasks could not be loaded.'
        });
        this.api.get('/me/performance').subscribe(p => this.perf = p);
        this.api.get('/leaderboard').subscribe(l => this.top = l.rows.slice(0, 5));
        this.api.get('/me/xp-history').subscribe(h => this.history = h);
        this.loadBadges();
        this.loadPlan();
      }
    });
  }
  label(t: string) { return ({ LESSON_COMPLETED: 'Lesson completed', QUIZ_PASSED: '📝 Quiz passed', COURSE_COMPLETED: '🎓 Course completed', PROBLEM_SOLVED: '💻 Problem solved', STREAK_BONUS: '🔥 Streak bonus' } as any)[t] || t; }
  taskCourses: TaskCourse[] = [];
  rewards: {code:string; xp:number; description:string}[] = [];
  taskStatus = 'Loading course tasks…';
  reward(code: string) { return this.rewards.find(rule => rule.code === code); }
  modulesDone(course: TaskCourse) { return course.modules.filter(m => m.total && m.completed === m.total).length; }
  badgeStatus = 'Loading badges…';
  badgeFailed = false;
  loadBadges() {
    this.badgeStatus = 'Loading badges…';
    this.badgeFailed = false;
    this.api.get('/me/badges').subscribe({
      next: badges => {
        this.badges = badges;
        this.badgeStatus = badges.length ? '' : 'No badges are available yet.';
      },
      error: () => { this.badgeFailed = true; this.badgeStatus = 'Could not load badges.'; }
    });
  }
  loadPlan() { this.api.get('/me/recommendations').subscribe(p => this.plan = p); }
  setLevel(level: string) { this.api.put('/me/level', { level }).subscribe(() => { this.me.user.level = level; this.coach = ''; this.loadPlan(); }); }
  loadCoach() {
    this.coachErr = ''; this.coachBusy = true;
    this.api.get('/me/recommendations/ai').subscribe({
      next: r => { this.coach = r.text; this.coachBusy = false; },
      error: e => { this.coachErr = this.api.msg(e); this.coachBusy = false; } });
  }
}
