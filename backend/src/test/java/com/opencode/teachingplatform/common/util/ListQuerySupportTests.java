package com.opencode.teachingplatform.common.util;

import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;
import org.junit.jupiter.api.Test;

import java.util.Comparator;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** {@link ListQuerySupport} 过滤、排序、切片单元测试。 */
class ListQuerySupportTests {

    private static final ListSortRegistry.SortSpec<Map<String, Object>> SPEC = ListSortRegistry.spec(
            "code", "asc", Map.of(
                    "code", Comparator.comparing(row -> String.valueOf(row.get("code"))),
                    "id", Comparator.comparingLong(row -> ((Number) row.get("id")).longValue())));

    private static Map<String, Object> row(long id, String code) {
        return Map.of("id", id, "code", code);
    }

    @Test
    void appliesDefaultSortAndPaginates() {
        List<Map<String, Object>> source = List.of(row(1L, "B"), row(2L, "A"), row(3L, "C"));
        PagedResult<Map<String, Object>> result = ListQuerySupport.apply(
                ListQuery.of(1, 2, null, null), source, SPEC, null);
        assertEquals(3, result.total());
        assertEquals(2, result.items().size());
        assertEquals("A", result.items().get(0).get("code"));
        assertEquals("B", result.items().get(1).get("code"));
    }

    @Test
    void appliesExplicitDescendingSort() {
        List<Map<String, Object>> source = List.of(row(1L, "B"), row(2L, "A"), row(3L, "C"));
        PagedResult<Map<String, Object>> result = ListQuerySupport.apply(
                ListQuery.of(1, 10, "id", "desc"), source, SPEC, null);
        assertEquals(3L, result.items().get(0).get("id"));
    }

    @Test
    void filtersBeforePagination() {
        List<Map<String, Object>> source = List.of(row(1L, "B"), row(2L, "A"), row(3L, "C"));
        PagedResult<Map<String, Object>> result = ListQuerySupport.apply(
                ListQuery.of(1, 10, "code", "asc"), source, SPEC,
                item -> ListQuerySupport.matches(String.valueOf(item.get("code")), "c"));
        assertEquals(1, result.total());
        assertEquals("C", result.items().get(0).get("code"));
    }

    @Test
    void returnsEmptyItemsForOutOfRangePage() {
        PagedResult<Map<String, Object>> result = ListQuerySupport.apply(
                ListQuery.of(5, 10, null, null), List.of(row(1L, "B")), SPEC, null);
        assertTrue(result.items().isEmpty());
        assertEquals(1, result.total());
    }

    @Test
    void rejectsUnknownSortField() {
        BusinessException exception = assertThrows(BusinessException.class,
                () -> ListQuerySupport.apply(
                        ListQuery.of(1, 10, "unknown", null), List.of(row(1L, "B")), SPEC, null));
        assertEquals(40000, exception.getCode());
    }

    @Test
    void matchesTreatsBlankKeywordAsNoFilter() {
        assertTrue(ListQuerySupport.matches(null, null));
        assertTrue(ListQuerySupport.matches(null, ""));
        assertTrue(ListQuerySupport.matches("AbC", "abc"));
    }

    @Test
    void matchesNullValueWithKeywordDoesNotMatch() {
        org.junit.jupiter.api.Assertions.assertFalse(ListQuerySupport.matches(null, "abc"));
    }
}
