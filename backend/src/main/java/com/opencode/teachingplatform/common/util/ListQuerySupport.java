package com.opencode.teachingplatform.common.util;

import com.opencode.teachingplatform.common.api.ListQuery;
import com.opencode.teachingplatform.common.api.PagedResult;
import com.opencode.teachingplatform.common.exception.BusinessException;

import java.util.Comparator;
import java.util.List;
import java.util.function.Predicate;

/**
 * 列表查询通用工具：按白名单排序、过滤后切片，构造统一分页结果。
 */
public final class ListQuerySupport {

    private ListQuerySupport() {
    }

    /** 过滤 + 排序 + 分页切片；非法排序字段返回 40000。 */
    public static <T> PagedResult<T> apply(
            ListQuery query, List<T> source,
            ListSortRegistry.SortSpec<T> spec,
            Predicate<T> filter) {
        String field = query.sortBy() == null || query.sortBy().isBlank()
                ? spec.defaultField() : query.sortBy();
        Comparator<T> comparator = spec.comparators().get(field);
        if (comparator == null) {
            throw new BusinessException(40000, "不支持的排序字段");
        }
        String direction = query.sortDir() == null ? spec.defaultDir() : query.sortDir();
        List<T> filtered = filter == null ? source : source.stream().filter(filter).toList();
        Comparator<T> effective = "desc".equalsIgnoreCase(direction) ? comparator.reversed() : comparator;
        List<T> sorted = filtered.stream().sorted(effective).toList();
        int from = Math.min((query.page() - 1) * query.pageSize(), sorted.size());
        int to = Math.min(from + query.pageSize(), sorted.size());
        return new PagedResult<>(List.copyOf(sorted.subList(from, to)), query.page(), query.pageSize(), sorted.size());
    }

    /** 关键词命中判定：null 与空白视为不筛选，大小写不敏感。 */
    public static boolean matches(String value, String keyword) {
        return keyword == null || keyword.isBlank()
                || (value == null ? "" : value).toLowerCase().contains(keyword.toLowerCase());
    }
}
