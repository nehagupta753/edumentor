# Upgrade audit and verification

## Baseline findings

The existing Spring Boot and Angular project already contained JWT authentication, Flyway migrations, Java course fixtures, authoring, enrollment, lesson progress, random question quizzes, PDF tooling, and AI provider settings. The baseline build reproduced the Java 23 Lombok failure, and baseline startup was blocked by MySQL rejecting the configured root login. Static inspection identified public instructor self-activation, missing course publication states, discarded submitted answers, a destructive retake quota reset, and random question selection with no adaptive difficulty.

## Implementation checklist

| Area | Status and scope |
| --- | --- |
| Stability | Maven annotation processing configured. Angular dependencies installed from the existing lockfile and the production bundle built. MySQL migrations V1–V16 verified on a separate MySQL 8.0.42 instance. |
| Public and role UI | Added landing page, public searchable course catalogue, compact navigation, login/application feedback, a two-column lesson and curriculum view, and role-specific headings and dashboard metrics. The full visual redesign and browser interaction matrix remain open. |
| Access and moderation | Added instructor activation through admin user management. Instructors author drafts, submit courses, and publish after approval. Admins can approve or reject pending courses. Existing courses are migrated as published. |
| Assessments | Saved answer-level evidence and duration. Added tagged question difficulty, persistent adaptive attempts and review, and retake quota resets that preserve results. Classic quizzes still use randomized questions. |
| Intelligence | Added configurable topic thresholds, an estimate based on recent attempts, same-quiz change, weak-topic study steps, and course-scoped instructor support indicators. Previous records contribute scores without retroactive answer details. |
| Gemini | Configured a current model preset and retained the existing tutor, flashcard, summary, quiz generation, and coaching endpoints. Live provider requests require local credentials and remain unverified. |
| Remaining modules | Timed tests, certificates, bookmarks, notifications, instructor report exports, broader course fixtures, video uploads, transcript workflow, instructor rejection records, and comprehensive admin reporting remain open. |

## API guide

Use [Swagger UI](http://localhost:8080/swagger-ui.html) for request schemas. Send the access token from login as a Bearer token for protected endpoints.

| Action | API and access |
| --- | --- |
| Browse published courses | `GET /api/courses` is public. Authenticated owners and administrators also see their authorized unpublished courses. |
| Apply as instructor | `POST /api/auth/register` accepts role `INSTRUCTOR`. It returns a user and null tokens while disabled. |
| Activate an instructor | `PUT /api/admin/users/{id}/enabled` with `{"enabled":true}` requires admin. |
| Moderate or publish a course | `PATCH /api/courses/{id}/publication` takes `publication`. Owners submit as `PENDING`, admins set `APPROVED` or `REJECTED`, and the owner or an admin sets an approved course to `PUBLISHED`. |
| Start adaptive quiz | `POST /api/quizzes/{id}/adaptive/start` requires an enrolled student. It resumes an open adaptive attempt. |
| Submit adaptive answer | `POST /api/quizzes/{id}/adaptive/{attemptId}/answer` takes `index` and `answer`. It returns the next question or completed review. |
| View assessment report | `GET /api/me/assessment-analysis` returns the authenticated student's history, topic classifications, and estimate. |
| View course support indicators | `GET /api/courses/{id}/analytics` requires the owner or an administrator. |

### Analysis rules

By default, five answered questions are required for a topic classification. Below 50% is Weak, from 50% through 74% is Needs improvement, and at least 75% is Strong. Configure `app.performance.minimum-answers`, `app.performance.weak-below`, and `app.performance.strong-from` through Spring Boot properties.

The score estimate weights the most recent five completed attempts from oldest to newest, with weights 1 through 5. It starts after the third attempt. Adaptive quizzes start from the learner's course score band, or Medium without history. Two consistent answers at the same difficulty move the target up or down. The engine favors weak topics within the nearest available difficulty and serves each question at most once per attempt.

## Test results

- `mvn.cmd test` passed two focused tests on Java 23 for score history, evidence thresholds, estimation, and adaptive difficulty changes.
- `npm.cmd ci` and `npm.cmd run build` succeeded with Node.js 24.16.0.
- Flyway applied all 16 migrations on the isolated MySQL instance.
- The API smoke test passed account approval and role denial, course creation and approval, enrollment, lesson completion, adaptive grading, topic detection, recommendations, reassessment, instructor analytics, and admin statistics.
- The configured login for the existing MySQL database on port 3306 returned SQLSTATE 28000. No migrations were applied to that database in the verification run.

The student performance page can filter assessment history by time period and download the selected rows as CSV. A two-module Database Management Systems course includes original notes, flashcards, explanations, and adaptive question banks.


The browser checks covered the landing page, public catalogue, search filtering, and navigation to sign-in. After correcting the development proxy, a login request with the browser origin returned HTTP 200 and a token. Post-login screens still require a full browser pass. Both assessment records from the three-role test were present after restarting the test services.

To repeat the API demonstration, point `scripts/test-demo-workflow.ps1 -ApiBase http://localhost:18080/api` at a disposable demo instance. Each run creates accounts, a course, quizzes, and assessment history.
