package com.opencode.teachingplatform.clazz.service;

import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.dto.ClassStudentView;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.student.entity.ClassMember;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 教师端本班学生列表：与校管端学生管理端点分离，复用同一套班级任教鉴权。
 */
@Service
public class TeacherClassStudentService {

    private final ClassRoomRepository classRoomRepository;
    private final ClassAccessService classAccessService;
    private final ClassMemberRepository classMemberRepository;
    private final SysUserRepository sysUserRepository;

    public TeacherClassStudentService(ClassRoomRepository classRoomRepository,
                                      ClassAccessService classAccessService,
                                      ClassMemberRepository classMemberRepository,
                                      SysUserRepository sysUserRepository) {
        this.classRoomRepository = classRoomRepository;
        this.classAccessService = classAccessService;
        this.classMemberRepository = classMemberRepository;
        this.sysUserRepository = sysUserRepository;
    }

    @Transactional(readOnly = true)
    public List<ClassStudentView> listClassStudents(CurrentUser currentUser, Long classId) {
        classRoomRepository.findByIdAndSchoolId(classId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "班级不存在"));
        classAccessService.assertTeacherAssignedToClass(currentUser, classId);

        List<Long> studentIds = classMemberRepository.findByClassId(classId).stream()
                .map(ClassMember::getStudentUserId)
                .distinct()
                .toList();
        if (studentIds.isEmpty()) {
            return List.of();
        }
        Map<Long, SysUser> users = sysUserRepository.findAllById(studentIds).stream()
                .collect(Collectors.toMap(SysUser::getId, Function.identity()));
        return studentIds.stream()
                .map(users::get)
                .filter(user -> user != null)
                .map(user -> new ClassStudentView(user.getId(), user.getUsername(), user.getDisplayName()))
                .sorted(Comparator.comparing(ClassStudentView::studentNo, Comparator.nullsLast(String::compareTo))
                        .thenComparing(ClassStudentView::id))
                .toList();
    }
}
