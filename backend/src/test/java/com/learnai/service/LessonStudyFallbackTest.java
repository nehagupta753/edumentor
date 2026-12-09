package com.learnai.service;

import com.learnai.common.Access;
import com.learnai.common.ApiException;
import com.learnai.dto.Dtos.SummaryRequest;
import com.learnai.model.Course;
import com.learnai.model.CourseModule;
import com.learnai.model.Lesson;
import com.learnai.model.User;
import com.learnai.repo.FlashcardRepository;
import com.learnai.repo.LessonRepository;
import com.learnai.repo.LessonSummaryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class LessonStudyFallbackTest {
  private final LessonRepository lessons = mock(LessonRepository.class);
  private final FlashcardRepository cards = mock(FlashcardRepository.class);
  private final AiGateway ai = mock(AiGateway.class);
  private final Access access = mock(Access.class);
  private final LessonSummaryRepository cache = mock(LessonSummaryRepository.class);
  private final OfflineStudyService offline = new OfflineStudyService(lessons, cards, null, null);
  private final User user = new User();

  @Test
  void lessonNotesProvideFlashcardsWithoutAProvider() {
    var lesson = lesson();
    var result = new FlashcardService(cards, lessons, ai, access, offline).forLesson(user, 1L);

    assertTrue(result.getFirst().question().contains("_____"));
    verify(access).requireEnrolledOrStaff(user, lesson.getModule().getCourse());
    verify(ai, never()).ask(any(), any(), anyList(), any());
    verify(cards, never()).saveAll(any());
  }

  @Test
  void unavailableProviderKeepsAllThreeSummaryModesUsable() {
    var lesson = lesson();
    when(cards.findByLesson(lesson)).thenReturn(List.of());
    when(ai.configured()).thenReturn(true);
    when(ai.ask(eq(user), anyString(), anyList(), anyString()))
        .thenThrow(new ApiException(HttpStatus.BAD_GATEWAY, "Provider unavailable"));
    var service = new SummaryService(ai, lessons, null, access, cache, offline);

    assertTrue(service.summarize(user, new SummaryRequest(1L, null, "SHORT")).startsWith("Key points"));
    assertTrue(service.summarize(user, new SummaryRequest(1L, null, "DETAILED")).startsWith("Lesson notes"));
    assertTrue(service.summarize(user, new SummaryRequest(1L, null, "EXAM")).contains("Practice questions"));
    verify(cache, never()).save(any());
  }

  private Lesson lesson() {
    var module = new CourseModule();
    module.setCourse(new Course());
    var lesson = new Lesson();
    lesson.setModule(module);
    lesson.setTitle("Variables");
    lesson.setContent("A variable stores a value that a program can read or update.");
    when(lessons.findById(1L)).thenReturn(Optional.of(lesson));
    return lesson;
  }
}
