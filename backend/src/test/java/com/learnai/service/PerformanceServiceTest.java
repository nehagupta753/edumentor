package com.learnai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnai.model.*;
import com.learnai.repo.QuizResultRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class PerformanceServiceTest {
  @Test
  void adjustsDifficultyOnlyAfterTwoConsistentAnswersAtTheSameLevel() {
    var medium = new QuizService.Snap("Question", List.of("Correct", "Wrong"), "Correct", "", 2, "Java");
    var easy = new QuizService.Snap("Question", List.of("Correct", "Wrong"), "Correct", "", 1, "Java");
    assertThat(QuizService.nextDifficulty(List.of(medium, medium), List.of("Correct", "Correct"))).isEqualTo(3);
    assertThat(QuizService.nextDifficulty(List.of(medium, medium), List.of("Wrong", "Wrong"))).isEqualTo(1);
    assertThat(QuizService.nextDifficulty(List.of(medium, medium), List.of("Correct", "Wrong"))).isEqualTo(2);
    assertThat(QuizService.nextDifficulty(List.of(medium, easy), List.of("Correct", "Correct"))).isEqualTo(1);
  }

  @Test
  void includesLegacyScoresWithoutInventingAnswersAndComparesReassessment() {
    var repository = mock(QuizResultRepository.class);
    var student = new User();
    var lesson = new Lesson();
    lesson.setId(4L);
    lesson.setTitle("Encapsulation");
    var quiz = new Quiz();
    quiz.setId(8L);
    quiz.setTitle("Class design");
    quiz.setLesson(lesson);
    when(repository.findByStudent(student)).thenReturn(List.of(
        score(3L, quiz, 80, "[{\"correct\":true,\"yourAnswer\":\"private\"}]"),
        score(1L, quiz, 20, null),
        score(2L, quiz, 40, "[{\"correct\":false,\"yourAnswer\":\"public\"},{\"correct\":false,\"yourAnswer\":null}]")));
    var service = new PerformanceService(repository, new ObjectMapper());
    ReflectionTestUtils.setField(service, "minimumAnswers", 5);
    ReflectionTestUtils.setField(service, "weakBelow", 50);
    ReflectionTestUtils.setField(service, "strongFrom", 75);

    var report = service.report(student);

    assertThat(report.average()).isEqualTo(47);
    assertThat(report.estimate()).isEqualTo(57);
    assertThat(report.history()).extracting(PerformanceService.Attempt::change).containsExactly(40, 20, null);
    assertThat(report.topics()).containsExactly(new PerformanceService.Topic(4L, "Encapsulation", 2, 50, "Insufficient data"));
  }

  private QuizResult score(long id, Quiz quiz, int percent, String evidence) {
    var result = new QuizResult();
    result.setId(id);
    result.setQuiz(quiz);
    result.setCreatedAt(LocalDateTime.of(2026, 1, 1, 0, 0).plusDays(id));
    result.setPercent(percent);
    result.setAnswerEvidence(evidence);
    return result;
  }
}
