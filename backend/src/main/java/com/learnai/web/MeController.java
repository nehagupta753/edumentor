package com.learnai.web;

import com.learnai.common.*;
import com.learnai.dto.Dtos.*;
import com.learnai.model.*;
import com.learnai.repo.*;
import com.learnai.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class MeController {
  private final XpEventRepository xp;
  private final UserBadgeRepository userBadges;
  private final LessonProgressRepository lessonProgress;
  private final ModuleRepository modules;
  private final LessonRepository lessons;
  private final CourseRepository courseRecords;
  private final XpRuleRepository rules;
  private final BadgeRepository badges;
  private final UserRepository users;
  private final XpService xpService;
  private final LeaderboardService leaderboard;
  private final UsageService usage;
  private final CourseService courses;
  private final ProgressService progress;
  private final RecommendationService recommendations;
  private final PerformanceService analysis;

  @GetMapping
  public MeDto me(@AuthenticationPrincipal User u) {
    List<BadgeDto> mine = userBadges.findByUser(u).stream()
        .map(b -> new BadgeDto(b.getBadge().getCode(), b.getBadge().getName(), b.getBadge().getDescription())).toList();
    boolean student = u.getRole() == Role.STUDENT;
    return new MeDto(Mappers.info(u), student ? xp.totalXp(u) : 0, student ? leaderboard.globalRank(u) : 0,
        mine, student ? xpService.streak(u) : 0, usage.status(u));
  }

  /** All badges with an "earned" flag (earned and locked badges are both shown on the dashboard). */
  @GetMapping("/badges")
  public List<Map<String, Object>> allBadges(@AuthenticationPrincipal User u) {
    Map<String, UserBadge> earned = new HashMap<>();
    userBadges.findByUser(u).forEach(b -> earned.put(b.getBadge().getCode(), b));
    long completed = lessonProgress.countByStudentAndCompletedTrue(u);
    return badges.findAll().stream().map(b -> {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("code", b.getCode()); m.put("name", b.getName()); m.put("description", b.getDescription());
      UserBadge award = earned.get(b.getCode());
      m.put("earned", award != null);
      m.put("awardedAt", award == null ? null : award.getAwardedAt());
      m.put("minXp", b.getMinXp());
      if ("FIRST_LESSON".equals(b.getCode()) || "FAST_LEARNER".equals(b.getCode()))
        m.put("completedLessons", completed);
      return m;
    }).toList();
  }

  @PutMapping("/level")
  public UserInfo level(@AuthenticationPrincipal User u, @RequestBody LevelRequest r) {
    if (r.level() == null) throw ApiException.badRequest("level required");
    u.setLevel(r.level());
    return Mappers.info(users.save(u));
  }

  @GetMapping("/courses") public List<CourseDto> myCourses(@AuthenticationPrincipal User u) { return courses.mine(u); }

  @GetMapping("/continue-learning")
  public ProgressService.ContinueLearning continueLearning(@AuthenticationPrincipal User u) {
    return progress.continueLearning(u);
  }

  @GetMapping("/xp-rules")
  public List<XpRuleDto> xpRules() {
    return rules.findAll().stream().map(r -> new XpRuleDto(r.getCode(), r.getXp(), r.getDescription())).toList();
  }

  /** Learning progress for every course the student is enrolled in. */
  @GetMapping("/progress")
  public List<Map<String, Object>> myProgress(@AuthenticationPrincipal User u) {
    List<Map<String, Object>> out = new ArrayList<>();
    if (u.getRole() != Role.STUDENT) return out;
    for (CourseDto c : courses.mine(u)) {
      CourseProgress p = progress.forCourse(u, c.id());
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("courseId", c.id()); m.put("title", c.title());
      m.put("completed", p.completed()); m.put("total", p.total()); m.put("percent", p.percent());
      Set<Long> completed = new HashSet<>();
      p.lessons().stream().filter(LessonProgressDto::completed).forEach(l -> completed.add(l.lessonId()));
      m.put("modules", courseRecords.findById(c.id()).stream()
          .flatMap(course -> modules.findByCourseOrderByPositionAsc(course).stream())
          .map(module -> {
            var entries = lessons.findByModuleOrderByPositionAsc(module);
            return new ModuleProgress(module.getId(), module.getTitle(),
                entries.stream().filter(l -> completed.contains(l.getId())).count(), entries.size());
          }).toList());
      out.add(m);
    }
    return out;
  }

  private record ModuleProgress(Long id, String title, long completed, int total) {}

  @GetMapping("/performance") public Map<String, Object> performance(@AuthenticationPrincipal User u) { return recommendations.performance(u); }

  @org.springframework.security.access.prepost.PreAuthorize("hasRole('STUDENT')")
  @GetMapping("/assessment-analysis")
  public PerformanceService.Report assessmentAnalysis(@AuthenticationPrincipal User u) { return analysis.report(u); }

  @GetMapping("/weekly-xp")
  public int[] weeklyXp(@AuthenticationPrincipal User u) {
    var monday = java.time.LocalDate.now().with(java.time.DayOfWeek.MONDAY);
    int[] totals = new int[7];
    for (var event : xp.findByStudentAndCreatedAtGreaterThanEqual(u, monday.atStartOfDay())) {
      totals[event.getCreatedAt().getDayOfWeek().getValue() - 1] += event.getXp();
    }
    return totals;
  }

  @GetMapping("/xp-history")
  public List<Map<String, Object>> xpHistory(@AuthenticationPrincipal User u) {
    return xp.findTop10ByStudentOrderByIdDesc(u).stream().map(e -> {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("type", e.getEventType()); m.put("xp", e.getXp()); m.put("createdAt", e.getCreatedAt().toString());
      m.put("courseId", e.getCourseId());
      return m;
    }).toList();
  }

  @GetMapping("/recommendations") public StudyPlanDto plan(@AuthenticationPrincipal User u) { return recommendations.plan(u); }
  @GetMapping("/recommendations/ai") public TextResponse coach(@AuthenticationPrincipal User u) { return new TextResponse(recommendations.aiCoach(u)); }
  @GetMapping("/ai-usage") public UsageStatus aiUsage(@AuthenticationPrincipal User u) { return usage.status(u); }
}
