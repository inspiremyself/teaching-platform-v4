import { computed, onMounted, onUnmounted, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { getSurveyDetail, listSurveyResponses } from '@/api/surveys';
import { SURVEY_QUESTION_TYPE, SURVEY_RENDER_MODE } from '@/types/enums';
import { questionMeta } from '@/utils/surveyForm';
import { formatDateTime } from '@/utils/format';
import type {
  SurveyAnswerMap,
  SurveyAnswerView,
  SurveyDetailView,
  SurveyQuestionView,
  SurveyResponseItem,
  SurveySectionView,
} from '@/types/survey';

/** 后端 ListQuery.MAX_PAGE_SIZE = 100；逐页拉全量答卷后在内存合并。 */
export const RESPONSE_PAGE_SIZE = 100;

export interface SurveyQueueItem {
  id: number;
  studentNo: string;
  studentName: string;
  submittedAt: string;
  statusLabel: string;
  answeredCount: number;
  totalCount: number;
  /** QueueItemVM 兼容字段（问卷队列无评分/状态筛选，填空占位） */
  status: string;
  objectiveScore: null;
  manualScore: null;
  totalScore: null;
}

export interface SurveyResponseWorkspaceState {
  loading: Ref<boolean>;
  loadError: Ref<string>;
  detail: Ref<SurveyDetailView | null>;
  responses: Ref<SurveyResponseItem[]>;
  selectedId: Ref<number | null>;
  keyword: Ref<string>;
  surveyId: ComputedRef<string>;
  sections: ComputedRef<SurveySectionView[]>;
  numbersBySection: ComputedRef<number[][]>;
  filteredItems: ComputedRef<SurveyQueueItem[]>;
  /** 内存分页：仅切片队列显示，详情选中仍基于 filteredItems */
  page: Ref<number>;
  pageSize: Ref<number>;
  pagedItems: ComputedRef<SurveyQueueItem[]>;
  setPage: (next: number) => void;
  setPageSize: (next: number) => void;
  selectedResponse: ComputedRef<SurveyResponseItem | null>;
  selectedIndex: ComputedRef<number>;
  previousItem: ComputedRef<SurveyQueueItem | null>;
  nextItem: ComputedRef<SurveyQueueItem | null>;
  answerMap: ComputedRef<SurveyAnswerMap>;
  answerValue: (question: SurveyQuestionView, answers: SurveyAnswerMap) => string | string[];
  fetchAll: () => Promise<void>;
  selectResponse: (id: number) => void;
  goPrevious: () => void;
  goNext: () => void;
  resetFilters: () => void;
  isMatrix: (section: SurveySectionView) => boolean;
}

export const SurveyResponseWorkspaceKey: InjectionKey<SurveyResponseWorkspaceState> = Symbol(
  'SurveyResponseWorkspaceState',
);

/** 答卷答案 → 只读渲染器的 modelValue：文本存字符串，选项统一存数组，由 answerValue 按题型收敛。 */
export function toSurveyAnswerMap(answers: SurveyAnswerView[]): SurveyAnswerMap {
  const map: SurveyAnswerMap = {};
  for (const answer of answers) {
    if (answer.textValue) {
      map[answer.questionId] = answer.textValue;
      continue;
    }
    map[answer.questionId] = answer.optionKeys ?? [];
  }
  return map;
}

/** 基于 questionMeta 的全局连续题号，按 sectionIndex 分组。 */
export function questionNumbersBySection(sections: SurveySectionView[]): number[][] {
  const groups: number[][] = [];
  for (const meta of questionMeta(sections)) {
    (groups[meta.sectionIndex] ??= []).push(meta.globalIndex);
  }
  return groups;
}

/** 已答题数：文本题非空文本、选择题至少一项。 */
export function answeredCount(answers: SurveyAnswerView[], questionIds: number[]): number {
  const answered = new Set(
    answers
      .filter(item => Boolean(item.textValue?.trim()) || Boolean(item.optionKeys?.length))
      .map(item => item.questionId),
  );
  return questionIds.filter(id => answered.has(id)).length;
}

function answerValueOf(question: SurveyQuestionView, answers: SurveyAnswerMap): string | string[] {
  const value = answers[question.id ?? -1];
  if (question.type === SURVEY_QUESTION_TYPE.MULTI) {
    if (Array.isArray(value)) return value;
    return typeof value === 'string' && value ? [value] : [];
  }
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

/** 统一数组存储按题型收敛为渲染器 modelValue：单选/文本为字符串，多选为数组。 */
export function toRendererAnswerMap(
  sections: SurveySectionView[],
  answers: SurveyAnswerView[],
): SurveyAnswerMap {
  const raw = toSurveyAnswerMap(answers);
  const map: SurveyAnswerMap = {};
  for (const question of sections.flatMap(section => section.questions)) {
    if (question.id === undefined) continue;
    map[question.id] = answerValueOf(question, raw);
  }
  return map;
}

export function useSurveyResponseWorkspace(): SurveyResponseWorkspaceState {
  const route = useRoute();
  const surveyId = computed(() => String(route.params.id ?? ''));
  const loading = ref(false);
  const loadError = ref('');
  const detail = ref<SurveyDetailView | null>(null);
  const responses = ref<SurveyResponseItem[]>([]);
  const selectedId = ref<number | null>(null);
  const keyword = ref('');
  let requestGeneration = 0;

  const sections = computed(() => detail.value?.sections ?? []);
  const numbersBySection = computed(() => questionNumbersBySection(sections.value));
  const questionIds = computed(() => sections.value.flatMap(section => section.questions.map(question => question.id ?? -1)));
  const totalCount = computed(() => questionIds.value.length);

  const queueItems = computed<SurveyQueueItem[]>(() =>
    responses.value.map(response => ({
      id: response.id,
      studentNo: response.studentNo,
      studentName: response.studentName ?? response.studentNo,
      submittedAt: response.submittedAt ? formatDateTime(response.submittedAt) : '',
      statusLabel: '已提交',
      answeredCount: answeredCount(response.answers ?? [], questionIds.value),
      totalCount: totalCount.value,
      status: '',
      objectiveScore: null,
      manualScore: null,
      totalScore: null,
    })),
  );

  const filteredItems = computed(() => {
    const needle = keyword.value.trim();
    const items = needle
      ? queueItems.value.filter(item => item.studentName.includes(needle) || item.studentNo.includes(needle))
      : queueItems.value;
    return items;
  });

  // 内存分页：只切片队列显示，与详情选中/goPrevious/goNext 解耦
  const page = ref(1);
  const pageSize = ref(10);
  const pagedItems = computed(() =>
    filteredItems.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
  );
  const setPage = (next: number) => { page.value = Math.max(1, next); };
  const setPageSize = (next: number) => { pageSize.value = Math.max(1, next); page.value = 1; };

  const selectedResponse = computed(
    () => responses.value.find(response => response.id === selectedId.value) ?? null,
  );
  const selectedIndex = computed(() => filteredItems.value.findIndex(item => item.id === selectedId.value));
  const previousItem = computed(() => {
    const index = selectedIndex.value;
    return index > 0 ? filteredItems.value[index - 1] : null;
  });
  const nextItem = computed(() => {
    const index = selectedIndex.value;
    return index >= 0 && index < filteredItems.value.length - 1 ? filteredItems.value[index + 1] : null;
  });
  const answerMap = computed(() =>
    toRendererAnswerMap(sections.value, selectedResponse.value?.answers ?? []),
  );

  const fetchAll = async () => {
    const generation = ++requestGeneration;
    loading.value = true;
    loadError.value = '';
    try {
      const first = await listSurveyResponses(surveyId.value, { page: 1, pageSize: RESPONSE_PAGE_SIZE });
      if (generation !== requestGeneration) return;
      const all = [...first.list];
      const totalPages = Math.max(1, Math.ceil(first.total / RESPONSE_PAGE_SIZE));
      for (let page = 2; page <= totalPages; page += 1) {
        const result = await listSurveyResponses(surveyId.value, { page, pageSize: RESPONSE_PAGE_SIZE });
        if (generation !== requestGeneration) return;
        all.push(...result.list);
      }
      if (!detail.value) detail.value = await getSurveyDetail(surveyId.value);
      if (generation !== requestGeneration) return;
      responses.value = all;
      selectedId.value = all[0]?.id ?? null;
    } catch (error) {
      if (generation !== requestGeneration) return;
      loadError.value = error instanceof Error ? error.message : '答卷加载失败';
    } finally {
      if (generation === requestGeneration) loading.value = false;
    }
  };

  const selectResponse = (id: number) => {
    selectedId.value = id;
  };
  const goPrevious = () => {
    if (previousItem.value) selectedId.value = previousItem.value.id;
  };
  const goNext = () => {
    if (nextItem.value) selectedId.value = nextItem.value.id;
  };
  const resetFilters = () => {
    keyword.value = '';
  };
  const isMatrix = (section: SurveySectionView) => section.renderMode === SURVEY_RENDER_MODE.MATRIX;

  onMounted(() => {
    void fetchAll();
  });

  onUnmounted(() => {
    requestGeneration += 1;
  });

  return {
    loading,
    loadError,
    detail,
    responses,
    selectedId,
    keyword,
    surveyId,
    sections,
    numbersBySection,
    filteredItems,
    page,
    pageSize,
    pagedItems,
    setPage,
    setPageSize,
    selectedResponse,
    selectedIndex,
    previousItem,
    nextItem,
    answerMap,
    answerValue: answerValueOf,
    fetchAll,
    selectResponse,
    goPrevious,
    goNext,
    resetFilters,
    isMatrix,
  };
}
