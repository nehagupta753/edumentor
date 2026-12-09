import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-courses',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    @if (!auth.user()) { <a class="wordmark" routerLink="/">EduMentor AI</a> }
    <div class="row" style="justify-content:space-between"><h2>Course catalogue</h2>
      @if (auth.hasRole('INSTRUCTOR', 'ADMIN')) { <button (click)="showNew = !showNew">{{ showNew ? '✕ Close' : '➕ New course' }}</button> }</div>
    @if (showNew) {
      <div class="card"><h3>Create a course</h3>
        <input placeholder="Course title" [(ngModel)]="title" />
        <textarea rows="3" placeholder="Description" [(ngModel)]="description"></textarea>
        <button (click)="create()">Create course</button></div>
    }
    @if (msg) { <div [class.okc]="ok" [class.err]="!ok">{{ msg }}</div> }
    @if (enrollmentError) {
      <div class="row"><p class="err" role="status">Could not load your enrollments.</p>
        <button class="secondary" (click)="loadEnrollments()">Retry</button></div>
    }
    <input type="search" aria-label="Search courses" placeholder="Search courses or instructors" [(ngModel)]="query">
    @if (loading) { <p role="status">Loading courses…</p> }
    <div class="grid">
      @for (c of filteredCourses; track c.id) {
        <div class="card">
          @if (editId === c.id) {
            <h3>Edit course</h3>
            <input placeholder="Title" [(ngModel)]="ef.title" />
            <textarea rows="3" placeholder="Description" [(ngModel)]="ef.description"></textarea>
            <div class="row"><button (click)="save(c)">Save</button><button class="secondary" (click)="editId = null">Cancel</button></div>
          } @else {
            <h3>{{ c.title }}</h3><p class="muted">{{ c.description }}</p><p class="muted">By {{ c.instructor }}</p>
            @if (canEdit(c) && c.publication !== 'PENDING') { <p class="muted">{{ c.publication }}</p> }
            <div class="row">
              @if (auth.user()) { <a class="btn" [routerLink]="['/courses', c.id]">Open</a> }
              @else { <a class="btn" routerLink="/login">Sign in to enroll</a> }
              @if (auth.hasRole('STUDENT')) {
                @if (enrolledIds.has(c.id)) {
                  <span class="pill course-enrolled">Enrolled</span>
                } @else if (!enrollmentError) {
                  <button class="secondary" (click)="enroll(c.id)" [disabled]="loadingEnrollments || enrollingIds.has(c.id)">
                    {{ loadingEnrollments ? 'Checking…' : enrollingIds.has(c.id) ? 'Enrolling…' : 'Enroll' }}
                  </button>
                }
              }
              @if (canEdit(c)) { <button class="secondary" (click)="startEdit(c)">✏ Edit</button><button class="danger" (click)="remove(c)">🗑 Delete</button> }
            </div>
            @if (canEdit(c)) {
              <div class="row" style="margin-top:10px">
                @if (c.publication === 'DRAFT' || c.publication === 'REJECTED') {
                  <button class="secondary" (click)="publication(c.id, 'PENDING')" [disabled]="updating.has(c.id)">{{ updating.has(c.id) ? 'Submitting…' : 'Submit for approval' }}</button>
                }
                @if (c.publication === 'PENDING') {
                  <span class="pill" role="status">Submitted · Awaiting admin approval</span>
                }
                @if (c.publication === 'PENDING' && auth.hasRole('ADMIN')) {
                  <button class="secondary" [disabled]="updating.has(c.id)" (click)="publication(c.id, 'APPROVED')">Approve</button>
                  <button class="secondary" [disabled]="updating.has(c.id)" (click)="publication(c.id, 'REJECTED')">Reject</button>
                }
                @if (c.publication === 'APPROVED') {
                  <button class="secondary" [disabled]="updating.has(c.id)" (click)="publication(c.id, 'PUBLISHED')">Publish course</button>
                }
              </div>
              @if (publicationErrors.get(c.id); as message) { <p class="err" role="alert">{{ message }}</p> }
            }
          }
        </div>
      } @empty { @if (!loading && ok) { <p>No courses match your search.</p> } }
    </div>`
})
export class CoursesComponent implements OnInit {
  courses: any[] = []; title = ''; description = ''; msg = ''; ok = true; showNew = false; editId: number | null = null; ef: any = {};
  query = '';
  loading = true;
  enrolledIds = new Set<number>();
  enrollingIds = new Set<number>();
  updating = new Set<number>();
  publicationErrors = new Map<number, string>();
  loadingEnrollments = false;
  enrollmentError = false;
  get filteredCourses() {
    const query = this.query.trim().toLowerCase();
    return this.courses.filter(course => [course.title, course.instructor, course.description]
      .some(field => typeof field === 'string' && field.toLowerCase().includes(query)));
  }
  constructor(private api: Api, public auth: AuthService, private route: ActivatedRoute) {}
  ngOnInit() {
    this.route.queryParamMap.subscribe(params => {
      if (params.get('create') === 'true' && this.auth.hasRole('INSTRUCTOR', 'ADMIN')) this.showNew = true;
    });
    this.load();
    if (this.auth.hasRole('STUDENT')) this.loadEnrollments();
  }
  loadEnrollments() {
    this.loadingEnrollments = true;
    this.enrollmentError = false;
    this.api.get<{id: number}[]>('/me/courses').subscribe({
      next: courses => {
        this.enrolledIds = new Set(courses.map(course => course.id));
        this.loadingEnrollments = false;
      },
      error: () => {
        this.enrollmentError = true;
        this.loadingEnrollments = false;
      }
    });
  }
  load() {
    this.loading = true;
    this.api.get('/courses').subscribe({
      next: courses => { this.courses = courses; this.loading = false; },
      error: error => { this.loading = false; this.say(false, this.api.msg(error)); }
    });
  }
  publication(id: number, publication: string) {
    if (this.updating.has(id)) return;
    this.updating.add(id);
    this.publicationErrors.delete(id);
    this.api.patch(`/courses/${id}/publication`, { publication }).subscribe({
      next: updated => {
        this.updating.delete(id);
        this.courses = this.courses.map(course => course.id === id ? updated : course);
      },
      error: error => {
        this.updating.delete(id);
        this.publicationErrors.set(id, this.api.msg(error));
      }
    });
  }
  canEdit(c: any) { return this.auth.hasRole('ADMIN') || (this.auth.hasRole('INSTRUCTOR') && c.instructorId === this.auth.user()?.id); }
  private say(ok: boolean, msg: string) { this.ok = ok; this.msg = msg; }
  create() {
    if (!this.title.trim()) { this.say(false, 'Enter a course title.'); return; }
    this.api.post('/courses', { title: this.title.trim(), description: this.description }).subscribe({
      next: () => { this.title = this.description = ''; this.showNew = false; this.say(true, '✅ Course created. Open it to add modules and lessons.'); this.load(); },
      error: e => this.say(false, this.api.msg(e)) });
  }
  startEdit(c: any) { this.editId = c.id; this.ef = { title: c.title, description: c.description }; this.msg = ''; }
  save(c: any) {
    if (!this.ef.title?.trim()) { this.say(false, 'The title cannot be empty.'); return; }
    this.api.put(`/courses/${c.id}`, { title: this.ef.title.trim(), description: this.ef.description }).subscribe({
      next: () => { this.editId = null; this.say(true, '✅ Course updated.'); this.load(); }, error: e => this.say(false, this.api.msg(e)) });
  }
  remove(c: any) {
    if (!confirm(`Delete the course "${c.title}" with all its modules, lessons and quizzes? This cannot be undone.`)) return;
    this.api.delete(`/courses/${c.id}`).subscribe({ next: () => { this.say(true, '🗑 Course deleted.'); this.load(); }, error: e => this.say(false, this.api.msg(e)) });
  }
  enroll(id: number) {
    if (this.loadingEnrollments || this.enrollmentError || this.enrolledIds.has(id) || this.enrollingIds.has(id)) return;
    this.enrollingIds.add(id);
    this.api.post(`/courses/${id}/enroll`).subscribe({
      next: () => {
        this.enrollingIds.delete(id);
        this.enrolledIds.add(id);
        this.say(true, 'Enrolled. Open the course to start learning.');
      },
      error: error => {
        this.enrollingIds.delete(id);
        this.say(false, this.api.msg(error));
      }
    });
  }
}
