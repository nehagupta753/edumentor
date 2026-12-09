package com.learnai.repo;
import com.learnai.model.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;
import java.util.*;
import java.time.*;

public interface LessonProgressRepository extends JpaRepository<LessonProgress, Long> {
  Optional<LessonProgress> findByStudentAndLesson(User student, Lesson lesson);
  List<LessonProgress> findByStudentAndLessonModuleCourseId(User student, Long courseId);
  long countByStudentAndCompletedTrueAndLessonModuleCourseId(User student, Long courseId);
  long countByStudentAndCompletedTrue(User student);

  @Query("""
      select p from LessonProgress p
      join fetch p.lesson l join fetch l.module m join fetch m.course c
      where p.student = :student and c.publication = :publication
        and exists (select e from Enrollment e where e.student = :student and e.course = c)
        and (p.completed = true or p.percentWatched > 0 or p.positionSeconds > 0)
      order by p.lastWatchedAt desc, p.id desc
      """)
  List<LessonProgress> activeLessons(@Param("student") User student,
      @Param("publication") CoursePublication publication);
}
