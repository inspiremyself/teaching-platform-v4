package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.auth.security.SecurityUtils;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.clazz.service.ClassAccessService;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.student.entity.ClassMember;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import com.opencode.teachingplatform.survey.dto.SurveyRequests.TargetInput;
import com.opencode.teachingplatform.survey.dto.SurveyTargetView;
import com.opencode.teachingplatform.survey.entity.SurveyTarget;
import com.opencode.teachingplatform.survey.enums.SurveyTypeCodes;
import com.opencode.teachingplatform.survey.repository.SurveyResponseRepository;
import com.opencode.teachingplatform.survey.repository.SurveyTargetRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** 发布目标校验、整组替换与学生可见集合；目标学校归属先于任教关系判定。 */
@Service
public class SurveyTargetService {

    private final ClassRoomRepository classRoomRepository;
    private final ClassAccessService classAccessService;
    private final ClassMemberRepository classMemberRepository;
    private final SysUserRepository sysUserRepository;
    private final SurveyTargetRepository targetRepository;
    private final SurveyResponseRepository responseRepository;

    public SurveyTargetService(ClassRoomRepository classRoomRepository,
                               ClassAccessService classAccessService,
                               ClassMemberRepository classMemberRepository,
                               SysUserRepository sysUserRepository,
                               SurveyTargetRepository targetRepository,
                               SurveyResponseRepository responseRepository) {
        this.classRoomRepository = classRoomRepository;
        this.classAccessService = classAccessService;
        this.classMemberRepository = classMemberRepository;
        this.sysUserRepository = sysUserRepository;
        this.targetRepository = targetRepository;
        this.responseRepository = responseRepository;
    }

    /** 全部目标先校验后写入；跨校 40400、未任教 40300、空/重复目标 40000。 */
    public void parseAndValidate(CurrentUser currentUser, List<TargetInput> targets) {
        if (targets == null || targets.isEmpty()) {
            throw new BusinessException(40000, "至少选择 1 个发布目标");
        }
        Set<String> seen = new HashSet<>();
        for (TargetInput target : targets) {
            if (target == null || target.targetId() == null) {
                throw new BusinessException(40000, "发布目标 ID 不能为空");
            }
            String type = SurveyTypeCodes.requireKnown(target.targetType(), "目标类型");
            if (!SurveyTypeCodes.CLASS.equals(type) && !SurveyTypeCodes.STUDENT.equals(type)) {
                throw new BusinessException(40000, "目标类型取值不支持：" + type);
            }
            if (!seen.add(type + ":" + target.targetId())) {
                throw new BusinessException(40000, "发布目标存在重复项");
            }
            if (SurveyTypeCodes.CLASS.equals(type)) {
                requireClassTarget(currentUser, target.targetId());
            } else {
                requireStudentTarget(currentUser, target.targetId());
            }
        }
    }

    private void requireClassTarget(CurrentUser currentUser, Long classId) {
        if (classRoomRepository.findByIdAndSchoolId(classId, currentUser.schoolId()).isEmpty()) {
            throw new BusinessException(40400, "班级不存在");
        }
        classAccessService.assertTeacherAssignedToClass(currentUser, classId);
    }

    private void requireStudentTarget(CurrentUser currentUser, Long studentUserId) {
        if (sysUserRepository.findByIdAndSchoolIdAndRole(
                studentUserId, currentUser.schoolId(), UserRole.STUDENT).isEmpty()) {
            throw new BusinessException(40400, "学生不存在");
        }
        List<ClassMember> memberships = classMemberRepository.findByStudentUserId(studentUserId);
        if (memberships.isEmpty()) {
            throw new BusinessException(40400, "学生不属于本校班级");
        }
        boolean inSchool = memberships.stream()
                .map(ClassMember::getClassId)
                .anyMatch(classId -> classRoomRepository.findByIdAndSchoolId(
                        classId, currentUser.schoolId()).isPresent());
        if (!inSchool) {
            throw new BusinessException(40400, "学生不属于本校班级");
        }
    }

    /** 先删后写在调用方同一事务内完成；flush 保证唯一键不会因延迟删除误判。 */
    @Transactional
    public void replaceTargets(CurrentUser currentUser, Long surveyId, List<TargetInput> targets) {
        parseAndValidate(currentUser, targets);
        targetRepository.deleteBySurveyId(surveyId);
        targetRepository.flush();
        for (TargetInput target : targets) {
            SurveyTarget row = new SurveyTarget();
            row.setSchoolId(currentUser.schoolId());
            row.setSurveyId(surveyId);
            row.setTargetType(SurveyTypeCodes.requireKnown(target.targetType(), "目标类型"));
            row.setTargetId(target.targetId());
            row.setCreatedBy(currentUser.id());
            targetRepository.save(row);
        }
    }

    public void replaceTargets(Long surveyId, List<TargetInput> targets) {
        replaceTargets(SecurityUtils.currentUser(), surveyId, targets);
    }

    /** 班级与学生两类目标取并集，由调用方再与状态、有效期条件合并。 */
    public Set<Long> visibleSurveyIds(Long schoolId, Long studentUserId) {
        if (schoolId == null || studentUserId == null) {
            return Set.of();
        }
        Set<Long> visible = new HashSet<>();
        List<ClassMember> memberships = classMemberRepository.findByStudentUserId(studentUserId);
        Set<Long> classIds = new HashSet<>();
        for (ClassMember membership : memberships) {
            classIds.add(membership.getClassId());
        }
        if (!classIds.isEmpty()) {
            for (SurveyTarget target : targetRepository.findBySchoolIdAndTargetTypeAndTargetIdIn(
                    schoolId, SurveyTypeCodes.CLASS, classIds)) {
                visible.add(target.getSurveyId());
            }
        }
        for (SurveyTarget target : targetRepository.findBySchoolIdAndTargetTypeAndTargetId(
                schoolId, SurveyTypeCodes.STUDENT, studentUserId)) {
            visible.add(target.getSurveyId());
        }
        return visible;
    }

    /** publish/copy 前复核已保存目标的任教关系与存在性，失效即 40000。 */
    public void validateExistingTargets(CurrentUser currentUser, Long surveyId) {
        List<TargetInput> inputs = new ArrayList<>();
        for (SurveyTarget target : targetRepository.findBySurveyId(surveyId)) {
            inputs.add(new TargetInput(target.getTargetType(), target.getTargetId()));
        }
        if (inputs.isEmpty()) {
            return;
        }
        parseAndValidate(currentUser, inputs);
    }

    public boolean hasAnswers(Long surveyId) {
        return responseRepository.existsBySurveyId(surveyId);
    }

    /** D26：有答卷后不再允许改设计或改目标。 */
    public void assertTargetsEditable(Long surveyId) {
        if (hasAnswers(surveyId)) {
            throw new BusinessException(40000, "已有答卷，问卷设计只读");
        }
    }

    /** 教师回显目标；targetName 为班级名或学生登录账号，缺失时保持空。 */
    public List<SurveyTargetView> describe(Long surveyId) {
        List<SurveyTargetView> views = new ArrayList<>();
        Map<Long, String> classNames = new LinkedHashMap<>();
        for (SurveyTarget target : targetRepository.findBySurveyId(surveyId)) {
            String name = null;
            if (SurveyTypeCodes.CLASS.equals(target.getTargetType())) {
                name = classNames.computeIfAbsent(target.getTargetId(), classId -> classRoomRepository
                        .findByIdAndSchoolId(classId, target.getSchoolId())
                        .map(room -> room.getName())
                        .orElse(null));
            } else if (SurveyTypeCodes.STUDENT.equals(target.getTargetType())) {
                name = sysUserRepository.findByIdAndSchoolId(target.getTargetId(), target.getSchoolId())
                        .map(user -> user.getUsername())
                        .orElse(null);
            }
            views.add(new SurveyTargetView(
                    target.getId(), target.getTargetType(), target.getTargetId(), name));
        }
        return views;
    }
}
