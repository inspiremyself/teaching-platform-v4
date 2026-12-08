package com.opencode.teachingplatform.survey.dto;

public record DimensionStat(
        String code,
        String name,
        Double mean,
        Integer answeredCount,
        Integer expectedCount
) {
}
