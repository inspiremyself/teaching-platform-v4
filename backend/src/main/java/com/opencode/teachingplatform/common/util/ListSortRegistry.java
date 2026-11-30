package com.opencode.teachingplatform.common.util;

import java.util.Comparator;
import java.util.Map;

/**
 * 列表排序白名单规格工厂。
 *
 * <p>各服务按自身视图数据结构持有 {@link SortSpec} 常量，排序字段由白名单映射到
 * Comparator，用户输入不参与 SQL 拼接。
 */
public final class ListSortRegistry {

    private ListSortRegistry() {
    }

    /** 排序规格：默认字段、默认方向、字段到比较器的白名单映射。 */
    public record SortSpec<T>(String defaultField, String defaultDir, Map<String, Comparator<T>> comparators) {
    }

    /** 构造一个排序规格；默认方向显式写死 asc / desc。 */
    public static <T> SortSpec<T> spec(String defaultField, String defaultDir, Map<String, Comparator<T>> comparators) {
        return new SortSpec<>(defaultField, defaultDir, Map.copyOf(comparators));
    }
}
