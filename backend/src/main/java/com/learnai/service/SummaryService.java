package com.learnai.service;

import com.learnai.common.*;
import com.learnai.dto.Dtos.SummaryRequest;
import com.learnai.model.*;
import com.learnai.repo.*;
import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SummaryService {
  private final AiGateway ai;
  private final LessonRepository lessons;
  private final RagService rag;
  private final Access access;
  private final LessonSummaryRepository cache;
  private final OfflineStudyService offline;

  /** Lesson summaries are generated once per (lesson, type, level) and cached, so repeated clicks cost nothing. */
  public String summarize(User u, SummaryRequest r) {
    String kind = r.type() == null ? "SHORT" : r.type().toUpperCase();
    if (!List.of("SHORT", "DETAILED", "EXAM").contains(kind)) kind = "SHORT";
    String level = (u.getLevel() == null ? Level.BEGINNER : u.getLevel()).name();
    String text;
    Long lessonId = r.lessonId();
    Lesson lesson = null;
    if (lessonId != null) {
      Lesson l = lessons.findById(lessonId).orElseThrow(() -> ApiException.notFound("Lesson"));
      access.requireEnrolledOrStaff(u, l.getModule().getCourse());
      var hit = cache.findByLessonIdAndKindAndLevel(lessonId, kind, level);
      if (hit.isPresent()) return hit.get().getBody();
      lesson = l;
      if (!ai.configured()) return offline.summary(lesson, kind);
      text = l.getTitle() + ". " + (l.getContent() != null ? l.getContent() : l.getDescription());
    } else if (r.documentId() != null) {
      text = rag.documentText(u, r.documentId(), 8000);
    } else throw ApiException.badRequest("lessonId or documentId is required");

    String style = switch (kind) {
      case "DETAILED" -> "a detailed summary organised with headings";
      case "EXAM" -> "an exam-oriented summary: key concepts, important definitions, and 3 likely exam questions";
      default -> "a short summary (max 5 sentences) followed by a list of key concepts";
    };
    String out;
    try {
      out = ai.ask(u, Prompts.SUMMARIZER, List.of(),
          "Write " + style + " for a " + level + " learner of the following material:\n\n" + Mappers.clip(text, 8000));
    } catch (ApiException e) {
      if (lesson != null) return offline.summary(lesson, kind);
      throw e;
    }
      if (lessonId != null) {
        LessonSummary s = new LessonSummary();
        s.setLessonId(lessonId); s.setKind(kind); s.setLevel(level); s.setBody(out);
        try { cache.save(s); } catch (Exception ignored) { /* a parallel request saved it first */ }
      }
      return out;
  }
}

