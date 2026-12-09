package com.learnai.service;

import com.learnai.common.*;
import com.learnai.model.*;
import com.learnai.repo.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
@RequiredArgsConstructor
public class InstructorService {
  private final CourseRepository courses;
  private final EnrollmentRepository enrollments;
  private final LessonRepository lessons;
  private final LessonProgressRepository progress;
  private final QuizResultRepository results;
  private final XpEventRepository xp;
  private final Access access;
  private final PerformanceService analysis;

  public List<Map<String, Object>> analytics(User u, Long courseId) {
    Course c = courses.findById(courseId).orElseThrow(() -> ApiException.notFound("Course"));
    access.requireOwnerOrAdmin(u, c);
    long total = lessons.countByModuleCourseId(courseId);
    List<Map<String, Object>> out = new ArrayList<>();
    for (Enrollment e : enrollments.findByCourse(c)) {
      User s = e.getStudent();
      long done = progress.countByStudentAndCompletedTrueAndLessonModuleCourseId(s, courseId);
      Double avg = results.averageForCourse(s, courseId);
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("studentId", s.getId());
      row.put("name", s.getName());
      row.put("xp", xp.courseXp(s, courseId));
      row.put("completedLessons", done);
      row.put("totalLessons", total);
      row.put("completionPercent", total == 0 ? 0 : done * 100 / total);
      row.put("avgQuizPercent", avg == null ? null : Math.round(avg));
      var report = analysis.reportForCourse(s, courseId);
      List<String> support = new ArrayList<>();
      if (report.history().stream().limit(3).filter(a -> a.percent() < 50).count() >= 2)
        support.add("At least two of the last three scores are below 50%");
      var weak = report.topics().stream().filter(t -> "Weak".equals(t.status())).map(PerformanceService.Topic::name).toList();
      if (!weak.isEmpty()) support.add("Practice needed in " + String.join(", ", weak));
      row.put("supportReasons", support);
      out.add(row);
    }
    return out;
  }
}
