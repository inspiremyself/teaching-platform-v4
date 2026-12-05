package com.opencode.teachingplatform.assignment;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

/** V35 布置目标表：列非空、唯一键与两个索引由 Flyway 在 H2 mem 中实际创建。 */
@SpringBootTest
@ActiveProfiles("test")
class TaskAssignmentTargetSchemaTests {

    private static final String TABLE = "task_assignment_target";

    @Autowired
    private DataSource dataSource;

    @Test
    void v35CreatesRequiredColumnsUniqueKeyAndIndexes() throws Exception {
        Map<String, Boolean> nullable = new HashMap<>();
        Set<String> indexNames = new HashSet<>();
        Map<String, List<String>> uniqueColumns = new HashMap<>();
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            for (String table : actualTableNames(meta)) {
                try (ResultSet rs = meta.getColumns(null, null, table, null)) {
                    while (rs.next()) {
                        nullable.put(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT),
                                rs.getInt("NULLABLE") == DatabaseMetaData.columnNullable);
                    }
                }
                try (ResultSet rs = meta.getIndexInfo(null, null, table, false, false)) {
                    while (rs.next()) {
                        String name = rs.getString("INDEX_NAME");
                        if (name == null) {
                            continue;
                        }
                        String upper = name.toUpperCase(Locale.ROOT);
                        indexNames.add(upper);
                        if (!rs.getBoolean("NON_UNIQUE")) {
                            int position = rs.getShort("ORDINAL_POSITION");
                            String column = rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT);
                            List<String> columns = uniqueColumns.computeIfAbsent(upper, key -> new ArrayList<>());
                            while (columns.size() < position) {
                                columns.add("");
                            }
                            columns.set(position - 1, column);
                        }
                    }
                }
            }
        }

        assertThat(nullable).containsKeys("school_id", "task_type", "task_id", "class_id",
                "target_type", "target_id", "created_by", "created_at", "updated_at");
        for (String column : List.of("school_id", "task_type", "task_id", "class_id",
                "target_type", "target_id", "created_by", "created_at", "updated_at")) {
            assertThat(nullable.get(column)).as(column + " NOT NULL").isFalse();
        }
        assertThat(indexNames).contains("IDX_TASK_ASSIGNMENT_TASK", "IDX_TASK_ASSIGNMENT_TARGET");
        assertThat(uniqueColumns.values()).contains(
                List.of("task_type", "task_id", "target_type", "target_id"));
    }

    private Set<String> actualTableNames(DatabaseMetaData meta) throws Exception {
        Set<String> names = new HashSet<>();
        try (ResultSet rs = meta.getTables(null, null, "%", new String[]{"TABLE"})) {
            while (rs.next()) {
                String name = rs.getString("TABLE_NAME");
                if (name != null && name.toLowerCase(Locale.ROOT).equals(TABLE)) {
                    names.add(name);
                }
            }
        }
        return names;
    }
}
