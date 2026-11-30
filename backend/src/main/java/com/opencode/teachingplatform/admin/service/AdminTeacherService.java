package com.opencode.teachingplatform.admin.service;

import com.opencode.teachingplatform.admin.dto.AdminRequests.ChangeTeacherStatusRequest;
import com.opencode.teachingplatform.admin.dto.AdminRequests.CreateTeacherRequest;
import com.opencode.teachingplatform.admin.dto.AdminRequests.UpdateTeacherRequest;
import com.opencode.teachingplatform.auth.entity.SysUser;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.clazz.repository.ClassTeacherRepository;
import com.opencode.teachingplatform.common.infra.audit.AuditAction;
import com.opencode.teachingplatform.common.infra.audit.AuditLogService;
import com.opencode.teachingplatform.common.infra.audit.AuditResourceType;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.UserStatus;
import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.enums.EnumValueParser;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.common.util.ListQuerySupport;
import com.opencode.teachingplatform.common.util.ListSortRegistry;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminTeacherService {

    private static final ListSortRegistry.SortSpec<Map<String, Object>> LIST_SORT_SPEC = ListSortRegistry.spec(
            "username",
            "asc",
            Map.of(
                    "username", Comparator.comparing(
                            view -> nullableStringValue(view.get("username")), Comparator.nullsLast(String::compareTo)),
                    "displayName", Comparator.comparing(
                            view -> nullableStringValue(view.get("displayName")), Comparator.nullsLast(String::compareTo)),
                    "id", AdminTeacherService::compareIds
            ));

    private final SysUserRepository sysUserRepository;
    private final ClassTeacherRepository classTeacherRepository;
    private final AuditLogService auditLogService;
    private final PasswordEncoder passwordEncoder;

    public AdminTeacherService(
            SysUserRepository sysUserRepository,
            ClassTeacherRepository classTeacherRepository,
            AuditLogService auditLogService,
            PasswordEncoder passwordEncoder
    ) {
        this.sysUserRepository = sysUserRepository;
        this.classTeacherRepository = classTeacherRepository;
        this.auditLogService = auditLogService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public PagedResult<Map<String, Object>> listTeachers(CurrentUser currentUser, ListQuery query,
                                                         String keyword, String status) {
        Long schoolId = currentUser.schoolId();
        UserStatus statusFilter = resolveStatusFilter(status);
        List<Map<String, Object>> views = sysUserRepository
                .findBySchoolIdAndRole(schoolId, UserRole.TEACHER).stream()
                .map(this::toView)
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
                || ListQuerySupport.matches(stringValue(view.get("displayName")), keyword);
    }

    private UserStatus resolveStatusFilter(String status) {
        return isBlank(status) || "ALL".equalsIgnoreCase(status.trim()) ? null : parseStatus(status);
    }

    @Transactional
    public Map<String, Object> createTeacher(CurrentUser currentUser, CreateTeacherRequest request) {
        Long schoolId = currentUser.schoolId();
        if (sysUserRepository.existsBySchoolIdAndUsername(schoolId, request.username())) {
            throw new BusinessException(40900, "用户名已存在");
        }
        SysUser teacher = new SysUser();
        teacher.setSchoolId(schoolId);
        teacher.setUsername(request.username().trim());
        teacher.setDisplayName(request.displayName().trim());
        teacher.setPasswordHash(passwordEncoder.encode(request.password()));
        teacher.setRole(UserRole.TEACHER);
        teacher.setStatus(UserStatus.ACTIVE);
        teacher.setMustChangePassword(false);
        try {
            SysUser saved = sysUserRepository.saveAndFlush(teacher);
            auditLogService.log(currentUser, AuditAction.TEACHER_CREATE, AuditResourceType.TEACHER, saved.getId(), Map.of("username", saved.getUsername()));
            return toView(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new BusinessException(40900, "用户名已存在");
        }
    }

    @Transactional
    public Map<String, Object> updateTeacher(CurrentUser currentUser, Long id, UpdateTeacherRequest request) {
        SysUser teacher = requireTeacher(currentUser, id);
        teacher.setDisplayName(request.displayName().trim());
        SysUser saved = sysUserRepository.save(teacher);
        auditLogService.log(currentUser, AuditAction.TEACHER_UPDATE, AuditResourceType.TEACHER, saved.getId(), Map.of("displayName", saved.getDisplayName()));
        return toView(saved);
    }

    @Transactional
    public Map<String, Object> changeStatus(CurrentUser currentUser, Long id, ChangeTeacherStatusRequest request) {
        SysUser teacher = requireTeacher(currentUser, id);
        teacher.setStatus(parseStatus(request.status()));
        SysUser saved = sysUserRepository.save(teacher);
        auditLogService.log(currentUser, AuditAction.TEACHER_STATUS, AuditResourceType.TEACHER, saved.getId(), Map.of("status", saved.getStatus().name()));
        return toView(saved);
    }

    private SysUser requireTeacher(CurrentUser currentUser, Long id) {
        return sysUserRepository.findByIdAndSchoolIdAndRole(id, currentUser.schoolId(), UserRole.TEACHER)
                .orElseThrow(() -> new BusinessException(40400, "教师不存在"));
    }

    private UserStatus parseStatus(String status) {
        return EnumValueParser.parse(UserStatus.class, status, "教师状态");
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

    private Map<String, Object> toView(SysUser teacher) {
        Map<String, Object> view = new LinkedHashMap<>();
        view.put("id", teacher.getId());
        view.put("username", teacher.getUsername());
        view.put("displayName", teacher.getDisplayName());
        view.put("status", teacher.getStatus().name());
        view.put("classCount", classTeacherRepository.countDistinctActiveClassesByTeacherUserId(teacher.getId(), teacher.getSchoolId()));
        return view;
    }
}
