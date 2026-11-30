package com.opencode.teachingplatform.common.api;

import com.opencode.teachingplatform.common.exception.BusinessException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** {@link ListQuery} 分页排序参数校验单元测试。 */
class ListQueryTests {

    @Test
    void defaultsPageAndPageSize() {
        ListQuery query = ListQuery.of(null, null, null, null);
        assertEquals(1, query.page());
        assertEquals(10, query.pageSize());
        assertNull(query.sortBy());
        assertNull(query.sortDir());
    }

    @Test
    void normalizesBlankSortFields() {
        ListQuery query = ListQuery.of(2, 20, "  ", " DESC ");
        assertEquals(2, query.page());
        assertEquals(20, query.pageSize());
        assertNull(query.sortBy());
        assertEquals("desc", query.sortDir());
    }

    @Test
    void rejectsInvalidPage() {
        BusinessException exception = assertThrows(BusinessException.class,
                () -> ListQuery.of(0, 10, null, null));
        assertEquals(40000, exception.getCode());
    }

    @Test
    void rejectsPageSizeOutOfRange() {
        assertThrows(BusinessException.class, () -> ListQuery.of(1, 0, null, null));
        assertThrows(BusinessException.class, () -> ListQuery.of(1, 101, null, null));
    }

    @Test
    void rejectsInvalidSortDirection() {
        BusinessException exception = assertThrows(BusinessException.class,
                () -> ListQuery.of(1, 10, "id", "sideways"));
        assertEquals(40000, exception.getCode());
    }
}
