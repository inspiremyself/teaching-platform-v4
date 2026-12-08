package com.opencode.teachingplatform.survey.service;

import com.opencode.teachingplatform.auth.security.CurrentUser;
import com.opencode.teachingplatform.common.exception.BusinessException;
import com.opencode.teachingplatform.survey.entity.Survey;
import com.opencode.teachingplatform.survey.entity.SurveyQuestionLibrary;
import com.opencode.teachingplatform.survey.repository.SurveyQuestionLibraryRepository;
import com.opencode.teachingplatform.survey.repository.SurveyRepository;
import org.springframework.stereotype.Service;

import java.util.Objects;

/** 问卷与题目库的统一所有权边界：不存在 40400，非本人 40300。 */
@Service
public class SurveyAccessService {

    private final SurveyRepository surveyRepository;
    private final SurveyQuestionLibraryRepository libraryRepository;

    public SurveyAccessService(SurveyRepository surveyRepository,
                               SurveyQuestionLibraryRepository libraryRepository) {
        this.surveyRepository = surveyRepository;
        this.libraryRepository = libraryRepository;
    }

    public Survey requireTeacherOwner(CurrentUser currentUser, Long surveyId) {
        requireTeacher(currentUser);
        Survey survey = surveyRepository.findByIdAndSchoolId(surveyId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "问卷不存在"));
        if (!Objects.equals(survey.getCreatedBy(), currentUser.id())) {
            throw new BusinessException(40300, "无权限访问该问卷");
        }
        return survey;
    }

    public void requireSchoolScope(CurrentUser currentUser, Long schoolId) {
        if (currentUser.schoolId() == null || !Objects.equals(currentUser.schoolId(), schoolId)) {
            throw new BusinessException(40300, "无权限访问该资源");
        }
    }

    public SurveyQuestionLibrary requireLibraryOwner(CurrentUser currentUser, Long libraryQuestionId) {
        requireTeacher(currentUser);
        SurveyQuestionLibrary question = libraryRepository.findByIdAndSchoolId(
                libraryQuestionId, currentUser.schoolId())
                .orElseThrow(() -> new BusinessException(40400, "题目库题目不存在"));
        if (!Objects.equals(question.getOwnerId(), currentUser.id())) {
            throw new BusinessException(40300, "无权限访问该题目库题目");
        }
        return question;
    }

    public void requireTeacher(CurrentUser currentUser) {
        if (currentUser.role() == null || !"TEACHER".equals(currentUser.role().name())) {
            throw new BusinessException(40300, "无权限访问该资源");
        }
    }
}
