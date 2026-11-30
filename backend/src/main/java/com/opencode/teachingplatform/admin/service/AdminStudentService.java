package com.opencode.teachingplatform.admin.service;

import com.opencode.teachingplatform.admin.dto.AdminRequests.ChangeStudentStatusRequest;
import com.opencode.teachingplatform.admin.dto.AdminRequests.CreateStudentRequest;
import com.opencode.teachingplatform.admin.dto.AdminRequests.ResetStudentPasswordRequest;
import com.opencode.teachingplatform.admin.dto.AdminRequests.UpdateStudentRequest;
import com.opencode.teachingplatform.student.dto.StudentRequests.ImportStudentsRequest;
import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.repository.UserLoginSessionRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.entity.ClassRoom;
import com.opencode.teachingplatform.clazz.repository.ClassRoomRepository;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.infra.audit.AuditAction;
import com.opencode.teachingplatform.common.infra.audit.AuditLogService;
import com.opencode.teachingplatform.common.infra.audit.AuditResourceType;
import com.opencode.teachingplatform.common.enums.EnumValueParser;
import com.opencode.teachingplatform.common.util.ListQuerySupport;
import com.opencode.teachingplatform.common.util.ListSortRegistry;
import com.opencode.teachingplatform.auth.LoginSessionStatus;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.UserStatus;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.student.dto.StudentRequests.ImportStudentRow;
import com.opencode.teachingplatform.student.entity.ClassMember;
import com.opencode.teachingplatform.student.repository.ClassMemberRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class AdminStudentService {

    private static final ListSortRegistry.SortSpec<Map<String, Object>> LIST_SORT_SPEC = ListSortRegistry.spec(
            "username",
            "asc",
            Map.of(
                    "username", Comparator.comparing(
                            view -> nullableStringValue(view.get("username")), Comparator.nullsLast(String::compareTo)),
                    "displayName", Comparator.comparing(
                            view -> nullableStringValue(view.get("displayName")), Comparator.nullsLast(String::compareTo)),
                    "id", AdminStudentService::compareIds
            ));

    private final SysUserRepository sysUserRepository;
    private final ClassRoomRepository classRoomRepository;
    private final ClassMemberRepository classMemberRepository;
    private final AuditLogService auditLogService;
    private final UserLoginSessionRepository userLoginSessionRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminStudentService(
            SysUserRepository sysUserRepository,
            ClassRoomRepository classRoomRepository,
            ClassMemberRepository classMemberRepository,
            AuditLogService auditLogService,
            UserLoginSessionRepository userLoginSessionRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.sysUserRepository = sysUserRepository;
        this.classRoomRepository = classRoomRepository;
        this.classMemberRepository = classMemberRepository;
        this.auditLogService = auditLogService;
        this.userLoginSessionRepository = userLoginSessionRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public PagedResult<Map<String, Object>> listStudents(CurrentUser currentUser, Long classId,
                                                         ListQuery query, String keyword, String status) {
        Long schoolId = currentUser.schoolId();
        UserStatus statusFilter = resolveStatusFilter(status);
        List<ClassRoom> classes = classId == null
                ? classRoomRepository.findBySchoolId(schoolId)
                : List.of(requireClass(currentUser, classId));
        List<Long> classIds = classes.stream().map(ClassRoom::getId).toList();
        List<Map<String, Object>> views = classIds.isEmpty()
                ? List.of()
                : classMemberRepository.findByClassIdIn(classIds).stream()
                        .map(member -> toView(member.getStudentUserId(), member.getClassId()))
                        .toList();
        return ListQuerySupport.apply(query, views, LIST_SORT_SPEC,
                view -> matchesFilters(view, keyword, statusFilter));
    }

    private boolean matchesFilters(Map<String, Object> view, String keyword, UserStatus status) {
        if (status != null && !status.name().equals(stringValue(view.get("status")))) {
            return false;
        }
        if (isBlank(keyword)) {
            return true;
        }
        return ListQuerySupport.matches(stringValue(view.get("username")), keyword)
                || ListQuerySupport.matches(stringValue(view.get("displayName")), keyword)
                || ListQuerySupport.matches(stringValue(view.get("className")), keyword);
    }

    private UserStatus resolveStatusFilter(String status) {
        return isBlank(status) || "ALL".equalsIgnoreCase(status.trim()) ? null : parseStatus(status);
    }

    @Transactional
    public Map<String, Object> createStudent(CurrentUser currentUser, CreateStudentRequest request) {
        Long schoolId = currentUser.schoolId();
        ClassRoom targetClass = requireClass(currentUser, request.classId());
        if (sysUserRepository.existsBySchoolIdAndUsername(schoolId, request.username())) {
            throw new BusinessException(40900, "用户名已存在");
        }
        SysUser student = buildStudent(schoolId, request.username(), request.displayName(), request.password());
        SysUser saved = saveStudentOrThrow(student);
        linkStudentToClass(saved.getId(), targetClass.getId());
        auditLogService.log(currentUser, AuditAction.STUDENT_CREATE, AuditResourceType.STUDENT, saved.getId(), Map.of(
                "username", saved.getUsername(),
                "classId", targetClass.getId()
        ));
        return toView(saved.getId(), targetClass.getId());
    }

    @Transactional
    public Map<String, Object> importStudents(CurrentUser currentUser, ImportStudentsRequest request) {
        ClassRoom targetClass = requireClass(currentUser, request.classId());
        List<Map<String, Object>> failures = new ArrayList<>();
        Set<String> seenUsernames = new HashSet<>();
        int successCount = 0;

        for (int index = 0; index < request.rows().size(); index++) {
            ImportStudentRow row = request.rows().get(index);
            String username = row.username();
            String reason = null;
            if (!seenUsernames.add(username) || sysUserRepository.existsBySchoolIdAndUsername(currentUser.schoolId(), username)) {
                reason = "username already exists";
            }

            if (reason != null) {
                failures.add(Map.of("row", index + 1, "reason", reason));
                continue;
            }

            try {
                SysUser saved = saveStudentOrThrow(buildStudent(currentUser.schoolId(), username, row.displayName(), row.password()));
                linkStudentToClass(saved.getId(), targetClass.getId());
                auditLogService.log(currentUser, AuditAction.STUDENT_CREATE, AuditResourceType.STUDENT, saved.getId(), Map.of(
                        "username", saved.getUsername(),
                        "classId", targetClass.getId(),
                        "source", "import"
                ));
                successCount++;
            } catch (BusinessException ex) {
                failures.add(Map.of("row", index + 1, "reason", "username already exists"));
            }
        }

        auditLogService.log(currentUser, AuditAction.STUDENT_IMPORT, AuditResourceType.CLASS, targetClass.getId(), Map.of(
                "classId", targetClass.getId(),
                "successCount", successCount,
                "failureCount", failures.size()
        ));

        return Map.of(
                "successCount", successCount,
                "failureCount", failures.size(),
                "failures", failures
        );
    }

    @Transactional
    public Map<String, Object> updateStudent(CurrentUser currentUser, Long studentId, UpdateStudentRequest request) {
        SysUser student = requireStudent(currentUser, studentId);
        ClassRoom targetClass = requireClass(currentUser, request.classId());
        student.setDisplayName(request.displayName().trim());
        sysUserRepository.save(student);

        ClassMember membership = classMemberRepository.findFirstByStudentUserId(studentId)
                .orElseThrow(() -> new BusinessException(40400, "学生不存在"));
        membership.setClassId(targetClass.getId());
        classMemberRepository.save(membership);
        auditLogService.log(currentUser, AuditAction.STUDENT_UPDATE, AuditResourceType.STUDENT, studentId, Map.of(
                "displayName", student.getDisplayName(),
                "classId", targetClass.getId()
        ));
        return toView(studentId, targetClass.getId());
    }

    @Transactional
    public Map<String, Object> changeStatus(CurrentUser currentUser, Long studentId, ChangeStudentStatusRequest request) {
        SysUser student = requireStudent(currentUser, studentId);
        student.setStatus(parseStatus(request.status()));
        sysUserRepository.save(student);
        auditLogService.log(currentUser, AuditAction.STUDENT_STATUS, AuditResourceType.STUDENT, studentId, Map.of(
                "status", student.getStatus().name()
        ));
        Long classId = classMemberRepository.findFirstByStudentUserId(studentId)
                .map(ClassMember::getClassId)
                .orElseThrow(() -> new BusinessException(40400, "学生不存在"));
        return toView(studentId, classId);
    }

    /**
     * 校管重置学生密码。
     *
     * <p>语义：直接覆盖 password_hash，即刻生效；不启用强制首登改密；
     * 同时将该学生当前 ACTIVE 登录会话置为 KICKED，使旧登录态失效。
     * 安全约束：新密码任何分支均不写入审计、日志与响应体。</p>
     */
    @Transactional
    public Map<String, Object> resetPassword(CurrentUser currentUser, Long studentId,
                                             ResetStudentPasswordRequest request) {
        SysUser student = requireStudent(currentUser, studentId);
        // 强度规则由 ResetStudentPasswordRequest 的校验注解保证，这里不再重复手写判断
        student.setPasswordHash(passwordEncoder.encode(request.password()));
        student.setMustChangePassword(false);
        sysUserRepository.save(student);

        // 校管重置密码后该学生全部在线设备失去登录态，不保留任何会话。
        OffsetDateTime now = OffsetDateTime.now();
        userLoginSessionRepository.kickActiveSessionsByUserId(
                studentId, LoginSessionStatus.ACTIVE, LoginSessionStatus.KICKED, now);

        auditLogService.log(currentUser, AuditAction.STUDENT_PASSWORD_RESET, AuditResourceType.STUDENT, studentId, Map.of(
                "username", student.getUsername(),
                "displayName", student.getDisplayName()
        ));
        return Map.of("reset", true);
    }

    private ClassRoom requireClass(CurrentUser currentUser, Long classId) {
        return classRoomRepository.findByIdAndSchoolId(classId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40300, "无权限访问该资源"));
    }

    private SysUser requireStudent(CurrentUser currentUser, Long studentId) {
        SysUser student = sysUserRepository.findByIdAndSchoolIdAndRole(studentId, currentUser.schoolId(), UserRole.STUDENT)
                .orElseThrow(() -> new BusinessException(40400, "学生不存在"));
        classMemberRepository.findFirstByStudentUserId(studentId)
                .orElseThrow(() -> new BusinessException(40400, "学生不存在"));
        return student;
    }

    private UserStatus parseStatus(String status) {
        return EnumValueParser.parse(UserStatus.class, status, "学生状态");
    }

    private static int compareIds(Object left, Object right) {
        Long leftId = parseLong(left);
        Long rightId = parseLong(right);
        if (leftId != null && rightId != null) {
            return Long.compare(leftId, rightId);
        }
        if (left == null && right == null) {
            return 0;
        }
        if (left == null) {
            return 1;
        }
        if (right == null) {
            return -1;
        }
        return String.valueOf(left).compareTo(String.valueOf(right));
    }

    private static Long parseLong(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value == null) {
            return null;
        }
        try {
            return Long.valueOf(String.valueOf(value).trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private static String stringValue(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private static String nullableStringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private SysUser buildStudent(Long schoolId, String username, String displayName, String password) {
        SysUser user = new SysUser();
        user.setSchoolId(schoolId);
        user.setUsername(username.trim());
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(UserRole.STUDENT);
        user.setDisplayName(displayName.trim());
        user.setStatus(UserStatus.ACTIVE);
        user.setMustChangePassword(false);
        return user;
    }

    private SysUser saveStudentOrThrow(SysUser student) {
        try {
            return sysUserRepository.saveAndFlush(student);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(40900, "用户名已存在");
        }
    }

    private void linkStudentToClass(Long studentId, Long classId) {
        ClassMember member = classMemberRepository.findFirstByStudentUserId(studentId).orElseGet(ClassMember::new);
        member.setClassId(classId);
        member.setStudentUserId(studentId);
        if (member.getJoinedAt() == null) {
            member.setJoinedAt(OffsetDateTime.now());
        }
        classMemberRepository.save(member);
    }

    private Map<String, Object> toView(Long studentId, Long classId) {
        SysUser student = sysUserRepository.findById(studentId).orElseThrow();
        ClassRoom classRoom = classRoomRepository.findById(classId).orElseThrow();
        Map<String, Object> view = new LinkedHashMap<>();
        view.put("id", student.getId());
        view.put("username", student.getUsername());
        view.put("displayName", student.getDisplayName());
        view.put("classId", classId);
        view.put("className", classRoom.getName());
        view.put("classCode", classRoom.getCode());
        view.put("status", student.getStatus().name());
        return view;
    }
}
