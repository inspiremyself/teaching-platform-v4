package com.opencode.teachingplatform.common.api;

import com.opencode.teachingplatform.common.exception.BusinessException;

/**
 * 列表查询统一参数：分页 + 排序。
 *
 * <p>{@code sortDir} 为 null 表示沿用接口默认方向，避免升序接口被 desc 兜底覆盖。
 */
public record ListQuery(int page, int pageSize, String sortBy, String sortDir) {

    public static final int DEFAULT_PAGE_SIZE = 10;
    public static final int MAX_PAGE_SIZE = 100;

    /** 解析请求参数并校验边界；非法值统一落在 40000 段位。 */
    public static ListQuery of(Integer page, Integer pageSize, String sortBy, String sortDir) {
        int normalizedPage = page == null ? 1 : page;
        int normalizedPageSize = pageSize == null ? DEFAULT_PAGE_SIZE : pageSize;
        if (normalizedPage < 1) {
            throw new BusinessException(40000, "页码必须从 1 开始");
        }
        if (normalizedPageSize < 1 || normalizedPageSize > MAX_PAGE_SIZE) {
            throw new BusinessException(40000, "每页条数必须在 1 到 100 之间");
        }
        String normalizedSortDir = sortDir == null || sortDir.isBlank() ? null : sortDir.trim().toLowerCase();
        if (normalizedSortDir != null && !"asc".equals(normalizedSortDir) && !"desc".equals(normalizedSortDir)) {
            throw new BusinessException(40000, "排序方向只能是 asc 或 desc");
        }
        return new ListQuery(
                normalizedPage,
                normalizedPageSize,
                sortBy == null || sortBy.isBlank() ? null : sortBy.trim(),
                normalizedSortDir);
    }
}
