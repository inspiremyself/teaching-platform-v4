package com.opencode.teachingplatform.survey;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/** V37：7 张表、5 个唯一键与 8 个索引由 Flyway 真实创建，维度/质检列已删除。 */
@SpringBootTest
@ActiveProfiles("test")
class SurveyMigrationTests {

    private static final List<String> TABLES = List.of(
            "survey", "survey_section", "survey_question_library", "survey_question",
            "survey_target", "survey_response", "survey_answer");

    private static final List<String> UNIQUE_KEYS = List.of(
            "UK_SURVEY_SECTION_ORDER", "UK_SURVEY_QUESTION_ORDER", "UK_SURVEY_TARGET",
            "UK_SURVEY_RESPONSE_ONCE", "UK_SURVEY_ANSWER_QUESTION");

    private static final List<String> INDEXES = List.of(
            "IDX_SURVEY_SCHOOL_STATUS", "IDX_SURVEY_CREATOR", "IDX_SURVEY_LIB_OWNER",
            "IDX_SURVEY_LIB_TYPE", "IDX_SURVEY_QUESTION_SURVEY", "IDX_SURVEY_TARGET_TARGET",
            "IDX_SURVEY_RESPONSE_SURVEY", "IDX_SURVEY_ANSWER_RESPONSE");

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanUp() {
        jdbcTemplate.update("DELETE FROM survey_answer WHERE response_id IN "
                + "(SELECT id FROM survey_response WHERE survey_id = 990001)");
        jdbcTemplate.update("DELETE FROM survey_response WHERE survey_id = 990001");
        jdbcTemplate.update("DELETE FROM survey_question WHERE survey_id = 990001");
        jdbcTemplate.update("DELETE FROM survey_section WHERE survey_id = 990001");
        jdbcTemplate.update("DELETE FROM survey_target WHERE survey_id = 990001");
        jdbcTemplate.update("DELETE FROM survey WHERE id = 990001");
    }

    @Test
    void v36CreatesSevenTablesAndConstraints() throws Exception {
        Set<String> actualTables = new HashSet<>();
        Set<String> indexNames = new HashSet<>();
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            try (ResultSet rs = meta.getTables(null, null, "%", new String[]{"TABLE"})) {
                while (rs.next()) {
                    String name = rs.getString("TABLE_NAME");
                    if (name != null && TABLES.contains(name.toLowerCase(Locale.ROOT))) {
                        actualTables.add(name.toLowerCase(Locale.ROOT));
                    }
                }
            }
            for (String table : TABLES) {
                try (ResultSet rs = meta.getIndexInfo(null, null, table, false, false)) {
                    while (rs.next()) {
                        String name = rs.getString("INDEX_NAME");
                        if (name != null) {
                            indexNames.add(name.toUpperCase(Locale.ROOT));
                        }
                    }
                }
            }
        }
        assertThat(actualTables).containsExactlyInAnyOrderElementsOf(TABLES);
        // H2 把 UNIQUE 约束索引命名为 <约束名>_INDEX_<序号>，MySQL 保留约束名本身。
        for (String uniqueKey : UNIQUE_KEYS) {
            assertThat(indexNames).as(uniqueKey).anySatisfy(name ->
                    assertThat(name.equals(uniqueKey) || name.startsWith(uniqueKey + "_INDEX_")).isTrue());
        }
        assertThat(indexNames).contains(INDEXES.toArray(String[]::new));
    }

    @Test
    void v37DropsDimensionAndValidationColumnsAndRebuildsResponseIndex() throws Exception {
        List<String> droppedColumns = List.of(
                "survey.dimensions_json", "survey.validation_rules_json",
                "survey_question_library.dimension_hint", "survey_question.dimension_code",
                "survey_response.valid");
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            for (String target : droppedColumns) {
                String[] parts = target.split("\\.");
                Set<String> columns = new HashSet<>();
                try (ResultSet rs = meta.getColumns(null, null, parts[0], null)) {
                    while (rs.next()) {
                        columns.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));
                    }
                }
                assertThat(columns).as(target).doesNotContain(parts[1]);
            }

            List<String> indexColumns = new ArrayList<>();
            try (ResultSet rs = meta.getIndexInfo(null, null, "survey_response", false, false)) {
                while (rs.next()) {
                    String name = rs.getString("INDEX_NAME");
                    if (name != null && name.equalsIgnoreCase("IDX_SURVEY_RESPONSE_SURVEY")) {
                        String column = rs.getString("COLUMN_NAME");
                        if (column != null) {
                            indexColumns.add(column.toLowerCase(Locale.ROOT));
                        }
                    }
                }
            }
            assertThat(indexColumns).containsExactly("survey_id");
        }
    }

    @Test
    void v38AddsScreeningConfigColumnsWithoutRestoringValid() throws Exception {
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            Set<String> surveyColumns = new HashSet<>();
            try (ResultSet rs = meta.getColumns(null, null, "survey", null)) {
                while (rs.next()) {
                    surveyColumns.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));
                }
            }
            assertThat(surveyColumns).contains("screening_question_id", "screening_valid_option_keys_json");

            Set<String> responseColumns = new HashSet<>();
            try (ResultSet rs = meta.getColumns(null, null, "survey_response", null)) {
                while (rs.next()) {
                    responseColumns.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));
                }
            }
            assertThat(responseColumns).as("valid 结果列不得恢复").doesNotContain("valid");
        }
    }

    @Test
    void nullableStudentIdAllowsMultipleNullsInUniqueKey() {
        jdbcTemplate.update("""
                INSERT INTO survey (id, school_id, title, status, identity_mode, is_template,
                                    created_by, created_at, updated_at)
                VALUES (990001, 1, 'NULL 唯一键测试', 'DRAFT', 'BIND_LOGIN', FALSE,
                        1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """);
        for (String studentNo : List.of("NULL-A", "NULL-B")) {
            jdbcTemplate.update("""
                    INSERT INTO survey_response (survey_id, student_user_id, student_no, status,
                                                 submitted_at, created_at, updated_at)
                    VALUES (990001, NULL, ?, 'SUBMITTED', CURRENT_TIMESTAMP,
                            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    """, studentNo);
        }
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM survey_response WHERE survey_id = 990001 AND student_user_id IS NULL",
                Long.class);
        assertThat(count).isEqualTo(2L);
    }
}
