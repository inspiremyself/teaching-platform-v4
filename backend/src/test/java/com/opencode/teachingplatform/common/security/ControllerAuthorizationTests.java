package com.opencode.teachingplatform.common.security;

import com.opencode.teachingplatform.admin.controller.AdminSubjectController;
import com.opencode.teachingplatform.auth.controller.AuthController;
import com.opencode.teachingplatform.exam.controller.ExamController;
import com.opencode.teachingplatform.homework.controller.HomeworkController;
import com.opencode.teachingplatform.lab.controller.LabController;
import com.opencode.teachingplatform.material.controller.MaterialController;
import com.opencode.teachingplatform.survey.controller.SurveyController;
import com.opencode.teachingplatform.survey.controller.SurveyQuestionLibraryController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ControllerAuthorizationTests {

    @Test
    void everyEndpointIsCoveredByMethodOrClassLevelPreAuthorize() throws Exception {
        List<String> uncovered = new ArrayList<>();
        for (Class<?> controller : controllers()) {
            boolean classLevel = controller.isAnnotationPresent(PreAuthorize.class);
            for (Method method : controller.getDeclaredMethods()) {
                if (!AnnotatedElementUtils.hasAnnotation(method, RequestMapping.class)) {
                    continue;
                }
                if (controller.equals(AuthController.class)) {
                    continue;
                }
                if (!classLevel && AnnotatedElementUtils.findMergedAnnotation(method, PreAuthorize.class) == null) {
                    uncovered.add(controller.getSimpleName() + "#" + method.getName());
                }
            }
        }
        assertThat(uncovered).isEmpty();
    }

    @Test
    void authControllerIsTheOnlyAnnotationException() throws Exception {
        assertThat(controllers()).contains(AuthController.class);
        assertThat(AuthController.class.isAnnotationPresent(PreAuthorize.class)).isFalse();
    }

    @Test
    void fixedAuthorizationValuesMatchTechnicalSpec() {
        assertThat(valueOf(ExamController.class, "list")).isEqualTo("hasAnyRole('TEACHER','STUDENT')");
        assertThat(valueOf(MaterialController.class, "list"))
                .isEqualTo("hasAnyRole('TEACHER','STUDENT','SCHOOL_ADMIN')");
        assertThat(valueOf(MaterialController.class, "download"))
                .isEqualTo("hasAnyRole('TEACHER','STUDENT','SCHOOL_ADMIN')");
        assertThat(valueOf(LabController.class, "previewAnswerImage"))
                .isEqualTo("hasAnyRole('TEACHER','STUDENT')");
        assertThat(valueOf(AdminSubjectController.class, "list"))
                .isEqualTo("hasAnyRole('SCHOOL_ADMIN','TEACHER')");
        assertThat(valueOf(AdminSubjectController.class, "create"))
                .isEqualTo("hasRole('SCHOOL_ADMIN')");
        assertThat(valueOf(AdminSubjectController.class, "update"))
                .isEqualTo("hasRole('SCHOOL_ADMIN')");
        assertThat(valueOf(AdminSubjectController.class, "changeStatus"))
                .isEqualTo("hasRole('SCHOOL_ADMIN')");
        assertThat(valueOf(AdminSubjectController.class, "listPlatform"))
                .isEqualTo("hasRole('SCHOOL_ADMIN')");
        assertThat(valueOf(AdminSubjectController.class, "enablePlatform"))
                .isEqualTo("hasRole('SCHOOL_ADMIN')");
    }

    @Test
    void platformSchoolControllerIsClassLevelPlatformAdminOnly() {
        Class<?> controller = com.opencode.teachingplatform.admin.controller.PlatformSchoolController.class;
        PreAuthorize annotation = controller.getAnnotation(PreAuthorize.class);
        assertThat(annotation).isNotNull();
        assertThat(annotation.value()).isEqualTo("hasRole('PLATFORM_ADMIN')");
        assertThat(controller.getAnnotation(RequestMapping.class).value())
                .containsExactly("/api/v1/admin/schools");
    }

    @Test
    void teacherClassStudentControllerIsClassLevelTeacherOnly() {
        Class<?> controller = com.opencode.teachingplatform.clazz.controller.TeacherClassStudentController.class;
        PreAuthorize annotation = controller.getAnnotation(PreAuthorize.class);
        assertThat(annotation).isNotNull();
        assertThat(annotation.value()).isEqualTo("hasRole('TEACHER')");
        assertThat(controller.getAnnotation(RequestMapping.class).value())
                .containsExactly("/api/v1/teacher/classes");
    }

    @Test
    void copyEndpointsAreTeacherOnly() {
        assertThat(valueOf(ExamController.class, "copy")).isEqualTo("hasRole('TEACHER')");
        assertThat(pathOf(ExamController.class, "copy")).containsExactly("/exams/{sourceExamId}/copy");
        assertThat(valueOf(HomeworkController.class, "copyHomework")).isEqualTo("hasRole('TEACHER')");
        assertThat(pathOf(HomeworkController.class, "copyHomework"))
                .containsExactly("/teacher/homeworks/{sourceHomeworkId}/copy");
    }

    @Test
    void surveyControllersAuthorizationMatchesTechnicalSpec() {
        Class<?> survey = SurveyController.class;
        assertThat(survey.getAnnotation(RequestMapping.class).value()).containsExactly("/api/v1");
        Map<String, String> roles = Map.ofEntries(
                Map.entry("teacherList", "hasRole('TEACHER')"),
                Map.entry("create", "hasRole('TEACHER')"),
                Map.entry("detail", "hasRole('TEACHER')"),
                Map.entry("update", "hasRole('TEACHER')"),
                Map.entry("delete", "hasRole('TEACHER')"),
                Map.entry("publish", "hasRole('TEACHER')"),
                Map.entry("close", "hasRole('TEACHER')"),
                Map.entry("copy", "hasRole('TEACHER')"),
                Map.entry("preview", "hasRole('TEACHER')"),
                Map.entry("results", "hasRole('TEACHER')"),
                Map.entry("responses", "hasRole('TEACHER')"),
                Map.entry("export", "hasRole('TEACHER')"),
                Map.entry("studentList", "hasRole('STUDENT')"),
                Map.entry("studentDetail", "hasRole('STUDENT')"),
                Map.entry("submit", "hasRole('STUDENT')"),
                Map.entry("adminList", "hasRole('SCHOOL_ADMIN')"),
                Map.entry("adminSummary", "hasRole('SCHOOL_ADMIN')"));
        roles.forEach((methodName, role) ->
                assertThat(valueOf(survey, methodName)).as(methodName).isEqualTo(role));
        Map<String, String> paths = Map.ofEntries(
                Map.entry("teacherList", "/surveys/teacher"),
                Map.entry("create", "/surveys"),
                Map.entry("detail", "/surveys/{id}"),
                Map.entry("update", "/surveys/{id}"),
                Map.entry("delete", "/surveys/{id}"),
                Map.entry("publish", "/surveys/{id}/publish"),
                Map.entry("close", "/surveys/{id}/close"),
                Map.entry("copy", "/surveys/{id}/copy"),
                Map.entry("preview", "/surveys/{id}/preview"),
                Map.entry("results", "/surveys/{id}/results"),
                Map.entry("responses", "/surveys/{id}/responses"),
                Map.entry("export", "/surveys/{id}/export"),
                Map.entry("studentList", "/student/surveys"),
                Map.entry("studentDetail", "/student/surveys/{id}"),
                Map.entry("submit", "/student/surveys/{id}/responses"),
                Map.entry("adminList", "/admin/surveys"),
                Map.entry("adminSummary", "/admin/surveys/{id}/summary"));
        paths.forEach((methodName, path) -> assertThat(pathOf(survey, methodName))
                .as(methodName).containsExactly(path));

        Class<?> library = SurveyQuestionLibraryController.class;
        assertThat(library.getAnnotation(RequestMapping.class).value())
                .containsExactly("/api/v1/teacher/survey-questions");
        for (String methodName : List.of("list", "create", "update", "delete")) {
            assertThat(valueOf(library, methodName)).as(methodName).isEqualTo("hasRole('TEACHER')");
        }
    }

    private String[] pathOf(Class<?> controller, String methodName) {
        for (Method method : controller.getDeclaredMethods()) {
            if (method.getName().equals(methodName)) {
                RequestMapping mapping = AnnotatedElementUtils.findMergedAnnotation(method, RequestMapping.class);
                assertThat(mapping).as(controller.getSimpleName() + "#" + methodName).isNotNull();
                return mapping.value();
            }
        }
        throw new AssertionError("method not found: " + controller.getSimpleName() + "#" + methodName);
    }

    private List<Class<?>> controllers() throws ClassNotFoundException {
        ClassPathScanningCandidateComponentProvider scanner =
                new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        List<Class<?>> result = new ArrayList<>();
        for (BeanDefinition definition : scanner.findCandidateComponents("com.opencode.teachingplatform")) {
            result.add(Class.forName(definition.getBeanClassName()));
        }
        return result;
    }

    private String valueOf(Class<?> controller, String methodName) {
        for (Method method : controller.getDeclaredMethods()) {
            if (!method.getName().equals(methodName)) {
                continue;
            }
            PreAuthorize annotation = AnnotatedElementUtils.findMergedAnnotation(method, PreAuthorize.class);
            assertThat(annotation).as(controller.getSimpleName() + "#" + methodName).isNotNull();
            return annotation.value();
        }
        throw new AssertionError("method not found: " + controller.getSimpleName() + "#" + methodName);
    }
}
