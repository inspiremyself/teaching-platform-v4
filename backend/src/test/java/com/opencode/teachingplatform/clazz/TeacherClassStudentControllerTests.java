package com.opencode.teachingplatform.clazz;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.opencode.teachingplatform.auth.UserRole;
import com.opencode.teachingplatform.auth.repository.SysUserRepository;
import com.opencode.teachingplatform.auth.repository.UserLoginSessionRepository;
import com.opencode.teachingplatform.auth.security.JwtTokenService;
import com.opencode.teachingplatform.testsupport.IntegrationTestAuthSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 教师班级学生端点：路径、字段映射与 studentNo 升序。角色注解由 ControllerAuthorizationTests 断言。 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class TeacherClassStudentControllerTests {

    private static final long TEACHER_ID = 1L;
    private static final long CLASS_ID = 1L;
    private static final long STUDENT_Z = 930101L;
    private static final long STUDENT_A = 930102L;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenService jwtTokenService;

    @Autowired
    private SysUserRepository sysUserRepository;

    @Autowired
    private UserLoginSessionRepository userLoginSessionRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @BeforeEach
    void seedStudents() {
        jdbcTemplate.update("DELETE FROM class_member WHERE id >= ?", 930100);
        jdbcTemplate.update("DELETE FROM sys_user WHERE id >= ?", 930100);
        insertStudent(STUDENT_Z, "zz930101", "赵学生");
        insertStudent(STUDENT_A, "aa930102", "钱学生");
    }

    @Test
    void teacherListsClassStudentsInStudentNoOrder() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/teacher/classes/{classId}/students", CLASS_ID)
                        .header("Authorization", bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.message").value("OK"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.data").isArray())
                .andReturn();

        JsonNode data = objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .get("data");
        List<String> studentNos = new ArrayList<>();
        List<String> names = new ArrayList<>();
        for (JsonNode node : data) {
            long id = node.get("id").asLong();
            if (id == STUDENT_Z || id == STUDENT_A) {
                studentNos.add(node.get("studentNo").asText());
                names.add(node.get("name").asText());
            }
        }
        assertThat(studentNos).containsExactly("aa930102", "zz930101");
        assertThat(names).containsExactly("钱学生", "赵学生");
    }

    private String bearer() {
        return IntegrationTestAuthSupport.bearerToken(jwtTokenService, sysUserRepository,
                userLoginSessionRepository, TEACHER_ID);
    }

    private void insertStudent(long id, String username, String displayName) {
        jdbcTemplate.update("INSERT INTO sys_user (id, school_id, username, password_hash, role, display_name, status) "
                        + "VALUES (?, 1, ?, '{noop}test', ?, ?, 'ACTIVE')",
                id, username, UserRole.STUDENT.name(), displayName);
        jdbcTemplate.update("INSERT INTO class_member (id, class_id, student_user_id, joined_at) "
                + "VALUES (?, ?, ?, CURRENT_TIMESTAMP)", id + 1000, CLASS_ID, id);
    }
}
