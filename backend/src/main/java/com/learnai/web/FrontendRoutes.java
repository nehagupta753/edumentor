package com.learnai.web;

import org.springframework.boot.autoconfigure.condition.ConditionalOnResource;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@ConditionalOnResource(resources = "classpath:/static/index.html")
public class FrontendRoutes implements WebMvcConfigurer {
  private static final String[] ROUTES = {
      "/", "/login", "/dashboard", "/my-courses", "/performance", "/courses", "/courses/{id}",
      "/lessons/{id}", "/tutor", "/quizzes", "/quiz/{id}", "/review/{id}",
      "/leaderboard", "/leaderboard/{courseId}", "/code", "/admin"
  };

  public static String[] paths() {
    return ROUTES.clone();
  }

  @Override
  public void addViewControllers(ViewControllerRegistry registry) {
    for (String route : ROUTES) {
      registry.addViewController(route).setViewName("forward:/index.html");
      if (!route.equals("/")) {
        registry.addViewController(route + "/").setViewName("forward:/index.html");
      }
    }
  }
}
