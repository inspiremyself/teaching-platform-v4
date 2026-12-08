package com.opencode.teachingplatform.survey;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.entity.ClassRoom;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.clazz.service.ClassAccessService;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.TargetInput;
import com.opencode.teachingplatform.survey.entity.SurveyTarget;
import com.opencode.teachingplatform.survey.repository.SurveyResponseRepository;
import com.opencode.teachingplatform.survey.repository.SurveyTargetRepository;
import com.opencode.teachingplatform.survey.service.SurveyTargetService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 目标校验顺序：跨校 40400 → 未任教 40300，空/重复 40000；有答卷禁改。 */
@ExtendWith(MockitoExtension.class)
class SurveyTargetServiceTests {

    private static final CurrentUser TEACHER =
            new CurrentUser(1L, "t9001", "教师", UserRole.TEACHER, 1L, "session");

    @Mock
    private ClassRoomRepository classRoomRepository;
    @Mock
    private ClassAccessService classAccessService;
    @Mock
    private ClassMemberRepository classMemberRepository;
    @Mock
    private SysUserRepository sysUserRepository;
    @Mock
    private SurveyTargetRepository targetRepository;
    @Mock
    private SurveyResponseRepository responseRepository;

    private SurveyTargetService service;

    @BeforeEach
    void setUp() {
        service = new SurveyTargetService(classRoomRepository, classAccessService,
                classMemberRepository, sysUserRepository, targetRepository, responseRepository);
    }

    @Test
    void targetValidationOrderAndCrossSchoolCodes() {
        assertThatThrownBy(() -> service.parseAndValidate(TEACHER, List.of()))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);

        when(classRoomRepository.findByIdAndSchoolId(9L, 1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.parseAndValidate(TEACHER,
                List.of(new TargetInput("CLASS", 9L))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40400);
        verify(classAccessService, never()).assertTeacherAssignedToClass(any(), any());

        ClassRoom room = new ClassRoom();
        when(classRoomRepository.findByIdAndSchoolId(11L, 1L)).thenReturn(Optional.of(room));
        doThrow(new BusinessException(40300, "无权限访问该资源"))
                .when(classAccessService).assertTeacherAssignedToClass(TEACHER, 11L);
        assertThatThrownBy(() -> service.parseAndValidate(TEACHER,
                List.of(new TargetInput("CLASS", 11L))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40300);

        when(sysUserRepository.findByIdAndSchoolIdAndRole(88L, 1L, UserRole.STUDENT))
                .thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.parseAndValidate(TEACHER,
                List.of(new TargetInput("STUDENT", 88L))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40400);

        when(classRoomRepository.findByIdAndSchoolId(12L, 1L)).thenReturn(Optional.of(room));
        assertThatThrownBy(() -> service.parseAndValidate(TEACHER, List.of(
                new TargetInput("CLASS", 12L), new TargetInput("CLASS", 12L))))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40000);
    }

    @Test
    void validateExistingTargetsRejectsMissingClass() {
        when(targetRepository.findBySurveyId(10L)).thenReturn(List.of());
        assertThatCode(() -> service.validateExistingTargets(TEACHER, 10L)).doesNotThrowAnyException();

        SurveyTarget target = new SurveyTarget();
        target.setTargetType("CLASS");
        target.setTargetId(99L);
        when(targetRepository.findBySurveyId(11L)).thenReturn(List.of(target));
        when(classRoomRepository.findByIdAndSchoolId(99L, 1L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.validateExistingTargets(TEACHER, 11L))
                .isInstanceOf(BusinessException.class).extracting("code").isEqualTo(40400);
    }

    @Test
    void hasAnswersRejectsTargetChange() {
        when(responseRepository.existsBySurveyId(10L)).thenReturn(true);
        assertThatThrownBy(() -> service.assertTargetsEditable(10L))
                .isInstanceOf(BusinessException.class)
                .satisfies(exception -> {
                    BusinessException business = (BusinessException) exception;
                    assertThat(business.getCode()).isEqualTo(40000);
                    assertThat(business.getMessage()).isEqualTo("已有答卷，问卷设计只读");
                });

        when(responseRepository.existsBySurveyId(10L)).thenReturn(false);
        assertThatCode(() -> service.assertTargetsEditable(10L)).doesNotThrowAnyException();
        verify(responseRepository, org.mockito.Mockito.times(2)).existsBySurveyId(eq(10L));
    }
}
