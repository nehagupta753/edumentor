package com.learnai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.learnai.model.QuizResult;
import com.learnai.model.User;
import com.learnai.repo.QuizResultRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class PerformanceService {
  private final QuizResultRepository results;
  private final ObjectMapper mapper;
  @Value("${app.performance.minimum-answers:5}") private int minimumAnswers;
  @Value("${app.performance.weak-below:50}") private int weakBelow;
  @Value("${app.performance.strong-from:75}") private int strongFrom;

  public record Attempt(long id, long quizId, String title, int percent,
                        LocalDateTime date, Long durationSeconds, Integer change) {}
  public record Topic(long lessonId, String name, int answered, int percent, String status) {}
  public record Report(Integer average, Integer estimate, int estimateSample,
                       List<Attempt> history, List<Topic> topics) {}

  @Transactional(readOnly = true)
  public Report report(User student) {
    return summarize(results.findByStudent(student));
  }

  @Transactional(readOnly = true)
  public Report reportForCourse(User student, Long courseId) {
    return summarize(results.findByStudentAndQuizLessonModuleCourseId(student, courseId));
  }

  private Report summarize(List<QuizResult> source) {
    List<QuizResult> ordered = new ArrayList<>(source);
    ordered.sort(Comparator.comparing(QuizResult::getCreatedAt).thenComparing(QuizResult::getId));
    Map<Long, Integer> previousScores = new HashMap<>();
    record TopicKey(long lessonId, String name) {}
    Map<TopicKey, int[]> counts = new LinkedHashMap<>();
    List<Attempt> history = new ArrayList<>();
    for (QuizResult result : ordered) {
      var quiz = result.getQuiz();
      var lesson = quiz.getLesson();
      Integer previous = previousScores.put(quiz.getId(), result.getPercent());
      history.add(new Attempt(result.getId(), quiz.getId(), quiz.getTitle(), result.getPercent(),
          result.getCreatedAt(), result.getDurationSeconds(), previous == null ? null : result.getPercent() - previous));
      if (result.getAnswerEvidence() == null) continue;
      try {
        for (var answer : mapper.readTree(result.getAnswerEvidence())) {
          var topic = new TopicKey(lesson.getId(), answer.path("topic").asText(lesson.getTitle()));
          int[] tally = counts.computeIfAbsent(topic, ignored -> new int[2]);
          if (answer.path("yourAnswer").asText("").isBlank()) continue;
          tally[0]++;
          if (answer.path("correct").asBoolean()) tally[1]++;
        }
      } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
        throw new IllegalStateException("Unable to read stored assessment evidence", ex);
      }
    }
    List<Topic> topics = new ArrayList<>();
    counts.forEach((topic, tally) -> {
      int percent = tally[0] == 0 ? 0 : Math.round(100f * tally[1] / tally[0]);
      String status = tally[0] < minimumAnswers ? "Insufficient data"
          : percent < weakBelow ? "Weak" : percent < strongFrom ? "Needs improvement" : "Strong";
      topics.add(new Topic(topic.lessonId(), topic.name(), tally[0], percent, status));
    });
    topics.sort(Comparator.comparingInt(Topic::percent).thenComparing(Topic::name));
    int sample = Math.min(history.size(), 5);
    Integer estimate = null;
    if (sample >= 3) {
      int weighted = 0;
      for (int i = 0; i < sample; i++) weighted += (i + 1) * history.get(history.size() - sample + i).percent();
      estimate = Math.round(2f * weighted / (sample * (sample + 1)));
    }
    Integer average = history.isEmpty() ? null : (int) Math.round(history.stream().mapToInt(Attempt::percent).average().orElseThrow());
    Collections.reverse(history);
    return new Report(average, estimate, sample, history, topics);
  }
}
