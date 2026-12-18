import { ACTIVITY_STATUS, ASSIGNMENT_TARGET_TYPE, SCORE_VISIBILITY_MODE, type AssignmentTargetType } from '@/types/enums';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { listClasses, listClassStudents } from '@/api/classes';
import { listSubjects } from '@/api/admin';
import type { AdminSubject } from '@/types/admin';
import {
  addHomeworkQuestionFromBank,
  addInlineHomeworkQuestion,
  changeHomeworkStatus,
  copyHomework,
  copyHomeworkQuestionToBank,
  createHomework,
  deleteHomeworkQuestion,
  getTeacherHomeworkDetail,
  listTeacherHomeworks,
  releaseHomeworkScores,
  updateHomework,
  updateHomeworkQuestion,
} from '@/api/homeworks';
import QuestionConfigList from '@/components/question-config/QuestionConfigList.vue';
import QuestionEditorDialog, {
  type QuestionEditorDialogSubmitPayload,
  type QuestionEditorDialogValue,
} from '@/components/question-config/QuestionEditorDialog.vue';
import QuestionPickerDialog from '@/components/question-config/QuestionPickerDialog.vue';
import type { ClassStudentOption, TeachingClass } from '@/types/class';
import type { ConfiguredQuestionItem } from '@/types/question-config';
import type {
  AddHomeworkQuestionFromBankRequest,
  CopyQuestionToBankResult,
  CreateHomeworkRequest,
  HomeworkListItem,
  HomeworkStatus,
  SaveHomeworkQuestionRequest,
  UpdateHomeworkRequest,
} from '@/types/homework';
import { ApiError } from '@/utils/request';
import { buildQuestionPayloadFromDraft, normalizeQuestionType } from '@/components/typed-editor/adapters/questionAdapter';
import {
  mapOptionsForList,
  mergeConfiguredQuestions,
  planTotalScore as sumPlanTotalScore,
  resequenceConfiguredQuestions,
} from '@/utils/questionConfig';
import { defaultScoreByType } from '@/constants/questionScoreDefaults';
import { usePagedList } from '@/composables/usePagedList';
import { taskActionStrategyOf } from '@/views/teacher/components/workbench/taskActionStrategies';
import { taskAdapterOf } from '@/views/teacher/components/workbench/taskAdapters';
import type { TaskRowVM, WorkbenchMeta } from '@/views/teacher/components/workbench/types';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';
import { formatDateTime } from '@/utils/format';
import type { InjectionKey } from 'vue';

export function useHomeworks() {
const router = useRouter();
const loading = ref(false);
const submitting = ref(false);
const copyingId = ref<number | null>(null);
const questionSubmitting = ref(false);
const detailLoading = ref(false);
const dialogVisible = ref(false);
const pickerVisible = ref(false);
const questionDialogVisible = ref(false);
const editingId = ref<number | null>(null);
const originalStatus = ref<HomeworkStatus>(ACTIVITY_STATUS.DRAFT);
const rows = ref<HomeworkListItem[]>([]);
const classOptions = ref<TeachingClass[]>([]);
const classStudents = ref<ClassStudentOption[]>([]);
const classStudentsLoading = ref(false);
const classStudentsError = ref<string | null>(null);
const targetLocked = ref(false);
const classStudentsGeneration = ref(0);
const hydratingTarget = ref(false);
const subjectOptions = ref<AdminSubject[]>([]);

const fetchSubjects = async () => {
  subjectOptions.value = await listSubjects('ACTIVE');
};
const configuredQuestions = ref<ConfiguredQuestionItem[]>([]);
/** 已落库的作业题目 id：用于计算删除集合与增量提交 */
const originalQuestionIds = ref<number[]>([]);
/** 作业保存成功后是否把本次内联题复制到题库 */
const saveToQuestionBank = ref(false);
const questionEditorMode = ref<'BANK' | 'INLINE'>('INLINE');
const activeConfiguredQuestionLocalId = ref<string | null>(null);

const form = reactive<CreateHomeworkRequest & { targetType: AssignmentTargetType; studentIds: number[] }>({
  title: '',
  description: '',
  classId: 0,
  status: ACTIVITY_STATUS.DRAFT,
  scoreVisibilityMode: SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM,
  attachmentPath: '',
  startAt: null,
  dueAt: null,
  subjectId: 0,
  targetType: ASSIGNMENT_TARGET_TYPE.CLASS,
  studentIds: [],
});

const clearClassStudents = () => {
  classStudentsGeneration.value += 1;
  classStudents.value = [];
  classStudentsLoading.value = false;
  classStudentsError.value = null;
};

const loadClassStudents = async (classId: number | null | undefined) => {
  if (!classId || form.targetType !== ASSIGNMENT_TARGET_TYPE.STUDENT) {
    clearClassStudents();
    return;
  }
  const generation = ++classStudentsGeneration.value;
  classStudentsLoading.value = true;
  classStudentsError.value = null;
  try {
    const students = await listClassStudents(classId);
    if (generation !== classStudentsGeneration.value) return;
    classStudents.value = students;
  } catch (error) {
    if (generation !== classStudentsGeneration.value) return;
    classStudents.value = [];
    const message = error instanceof Error ? error.message : '';
    classStudentsError.value = message ? `学生列表加载失败：${message}` : '学生列表加载失败，请重试';
  } finally {
    if (generation === classStudentsGeneration.value) {
      classStudentsLoading.value = false;
    }
  }
};

watch(
  () => [form.classId, form.targetType] as const,
  ([classId, targetType]) => {
    if (hydratingTarget.value) return;
    form.studentIds = [];
    clearClassStudents();
    if (typeof classId === 'number' && targetType === ASSIGNMENT_TARGET_TYPE.STUDENT) {
      void loadClassStudents(classId);
    }
  },
  { immediate: true, flush: 'sync' },
);

const targetFieldsOf = () => ({
  targetType: form.targetType,
  studentIds: form.targetType === ASSIGNMENT_TARGET_TYPE.CLASS ? [] : [...form.studentIds],
});

/** 点名布置没有学生时不能静默按整班保存。 */
const rejectEmptyNamedTarget = () => {
  if (form.targetType !== ASSIGNMENT_TARGET_TYPE.STUDENT || form.studentIds.length > 0) {
    return false;
  }
  ElMessage.warning(classStudentsError.value || '请至少选择 1 名学生');
  return true;
};

/** 编辑态已存在的提交数量：>0 时锁定班级与“回退草稿”，与后端状态机保持一致。 */
const editingSubmissionCount = ref(0);

const currentConfiguredQuestion = computed(
  () => configuredQuestions.value.find(item => item.localId === activeConfiguredQuestionLocalId.value) ?? null,
);

/** 已发布/已关闭：禁止新增、编辑、删除与改分 */
const questionContentLocked = computed(() => form.status === ACTIVITY_STATUS.PUBLISHED || form.status === ACTIVITY_STATUS.CLOSED);

/** 已关闭：连排序也禁止 */
const questionReorderLocked = computed(() => form.status === ACTIVITY_STATUS.CLOSED);

const questionLockHint = computed(() => {
  if (form.status === ACTIVITY_STATUS.PUBLISHED) return '已发布作业仅支持调整排序；新增、编辑、删除与改分均已禁用。';
  if (form.status === ACTIVITY_STATUS.CLOSED) return '已关闭作业不可再调整题目。';
  return '';
});

const currentEditorQuestion = computed<QuestionEditorDialogValue | null>(() => {
  const current = questionDialogVisible.value ? currentConfiguredQuestion.value : null;
  if (!current) {
    return null;
  }

  // 编辑器要求 analysisText 为字符串，历史快照可能为 null
  return { ...current, analysisText: current.analysisText ?? '' };
});

const questionDialogDescription = computed(() =>
  questionEditorMode.value === 'BANK'
    ? '修改仅作用于本作业快照，不同步题库；题库资产请到题库管理台维护。'
    : '维护本作业内联题的题干、选项、答案与解析，保存后写入题目清单。',
);

const questionDialogSubmitText = computed(() => (questionEditorMode.value === 'BANK' ? '保存作业题目' : '保存内联题'));

const fetchHomeworks = async () => {
  loading.value = true;
  try {
    await p.load();
    rows.value = p.rows.value.map(row => row.raw as HomeworkListItem);
  } finally {
    loading.value = false;
  }
};

const fetchClasses = async () => {
  const response = await listClasses();
  classOptions.value = response.list;
};

const resetForm = () => {
  form.title = '';
  form.description = '';
  form.targetType = ASSIGNMENT_TARGET_TYPE.CLASS;
  form.studentIds = [];
  form.classId = classOptions.value[0]?.id ?? 0;
  form.status = ACTIVITY_STATUS.DRAFT;
  form.attachmentPath = '';
  form.startAt = null;
  form.dueAt = null;
  form.scoreVisibilityMode = SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM;
  form.subjectId = subjectOptions.value[0]?.id ?? 0;
  targetLocked.value = false;
  clearClassStudents();
  editingSubmissionCount.value = 0;
  editingId.value = null;
  originalStatus.value = ACTIVITY_STATUS.DRAFT;
  configuredQuestions.value = [];
  originalQuestionIds.value = [];
  saveToQuestionBank.value = false;
  activeConfiguredQuestionLocalId.value = null;
};

const resetFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('status', undefined);
  p.setFilter('classId', undefined);
  p.setFilter('deadlineBucket', undefined);
  void p.onFilterChange();
};

const buildPayload = (): CreateHomeworkRequest => ({
  title: form.title.trim(),
  description: form.description.trim(),
  classId: form.classId,
  status: form.status,
  scoreVisibilityMode: form.scoreVisibilityMode ?? null,
  attachmentPath: form.attachmentPath?.trim() || null,
  startAt: form.startAt || null,
  dueAt: form.dueAt || null,
  subjectId: form.subjectId,
  ...targetFieldsOf(),
});

/** 编辑态选中「保持原值」时省略 subjectId，避免覆盖历史 NULL / 原学科 */
const buildUpdatePayload = (payload: CreateHomeworkRequest): UpdateHomeworkRequest => {
  if (form.subjectId) {
    return payload;
  }
  const { subjectId: _omitted, ...rest } = payload;
  return rest;
};

const openCreateDialog = () => {
  resetForm();
  dialogVisible.value = true;
};

const openEditDialog = async (row: HomeworkListItem) => {
  // 先拉取详情再打开弹窗，避免加载失败时教师面对空题目清单
  detailLoading.value = true;
  try {
    const detail = await getTeacherHomeworkDetail(row.id);
    editingId.value = row.id;
    editingSubmissionCount.value = row.submissionCount ?? 0;
    originalStatus.value = detail.status;
    form.title = detail.title;
    form.description = detail.description;
    hydratingTarget.value = true;
    try {
      form.classId = detail.classId;
      form.targetType = detail.targetType ?? ASSIGNMENT_TARGET_TYPE.CLASS;
      form.studentIds = [...(detail.studentIds ?? [])];
      targetLocked.value = Boolean(row.targetLocked);
      if (form.targetType === ASSIGNMENT_TARGET_TYPE.STUDENT && form.classId) {
        void loadClassStudents(form.classId);
      } else {
        clearClassStudents();
      }
    } finally {
      hydratingTarget.value = false;
    }
    form.status = detail.status;
    form.attachmentPath = detail.attachmentPath || '';
    form.startAt = detail.startAt || null;
    form.dueAt = detail.dueAt || null;
    form.scoreVisibilityMode = detail.scoreVisibilityMode || SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM;
    // 详情不含 subjectId；编辑态默认「保持原值」，用户主动改选才提交新值
    form.subjectId = 0;
    configuredQuestions.value = detail.questions.map(question => ({
      localId: `hwq-${question.id}`,
      homeworkQuestionId: question.id,
      questionBankId: question.questionId,
      sourceType: question.questionId != null ? 'BANK' : 'INLINE',
      questionType: question.type,
      stem: question.stem,
      sortOrder: question.sortOrder,
      score: question.score,
      options: question.options.map(option => ({ key: option.key, label: option.content })),
      optionsJson: question.optionsJson,
      answerJson: question.answerJson,
      analysisText: question.analysisText,
      scoringConfigJson: question.scoringConfigJson,
    }));
    originalQuestionIds.value = detail.questions.map(question => question.id);
    saveToQuestionBank.value = false;
    activeConfiguredQuestionLocalId.value = null;
    dialogVisible.value = true;
  } catch {
    ElMessage.error('作业详情加载失败，请重试');
  } finally {
    detailLoading.value = false;
  }
};

const buildConfiguredInlineQuestion = (
  editorPayload: QuestionEditorDialogSubmitPayload,
  current?: ConfiguredQuestionItem | null,
): ConfiguredQuestionItem => {
  const questionPayload = buildQuestionPayloadFromDraft(editorPayload.draft, {
    code: editorPayload.code,
    type: editorPayload.type,
    difficulty: editorPayload.difficulty,
    analysisText: editorPayload.analysisText,
  });

  return {
    localId: current?.localId ?? `inline-${Date.now()}`,
    homeworkQuestionId: current?.homeworkQuestionId ?? null,
    questionBankId: null,
    sourceType: 'INLINE',
    questionType: questionPayload.type,
    stem: questionPayload.stem,
    sortOrder: current?.sortOrder ?? configuredQuestions.value.length + 1,
    score: current?.score ?? defaultScoreByType(questionPayload.type),
    options: mapOptionsForList(questionPayload.optionsJson),
    optionsJson: questionPayload.optionsJson,
    answerJson: questionPayload.answerJson,
    analysisText: questionPayload.analysisText,
    // 编辑态保留原评分参数，避免已发布作业仅改排序时因 scoringConfig 差异被误判为内容变更
    scoringConfigJson: current?.scoringConfigJson ?? null,
  };
};

/** BANK 行只更新本作业快照：保留原题 id、题库 id 与复制写入的评分参数 */
const buildConfiguredBankQuestion = (
  editorPayload: QuestionEditorDialogSubmitPayload,
  current: ConfiguredQuestionItem,
): ConfiguredQuestionItem => ({
  ...buildConfiguredInlineQuestion(editorPayload, current),
  sourceType: 'BANK',
  questionBankId: current.questionBankId,
  homeworkQuestionId: current.homeworkQuestionId ?? null,
});

const openQuestionPicker = () => {
  pickerVisible.value = true;
};

const openInlineQuestionEditor = () => {
  questionEditorMode.value = 'INLINE';
  activeConfiguredQuestionLocalId.value = null;
  questionDialogVisible.value = true;
};

const applyPickedQuestions = (items: ConfiguredQuestionItem[]) => {
  configuredQuestions.value = mergeConfiguredQuestions(configuredQuestions.value, items, { includeInline: true });
  ElMessage.success(`已带入 ${items.length} 道题目配置`);
};

const handleConfiguredQuestionsReorder = (items: ConfiguredQuestionItem[]) => {
  configuredQuestions.value = items;
};

const handleConfiguredQuestionScoreChange = ({ localId, score }: { localId: string; score: number }) => {
  configuredQuestions.value = configuredQuestions.value.map(item => (item.localId === localId ? { ...item, score } : item));
};

const removeConfiguredQuestion = (localId: string) => {
  configuredQuestions.value = resequenceConfiguredQuestions(
    configuredQuestions.value.filter(item => item.localId !== localId),
  );
};

const editConfiguredQuestion = (item: ConfiguredQuestionItem) => {
  if (questionContentLocked.value || detailLoading.value) {
    return;
  }

  activeConfiguredQuestionLocalId.value = item.localId;
  questionEditorMode.value = item.sourceType;
  questionDialogVisible.value = true;
};

const submitConfiguredQuestion = (editorPayload: QuestionEditorDialogSubmitPayload) => {
  const current = currentConfiguredQuestion.value;

  if (questionEditorMode.value === 'BANK') {
    if (!current) {
      return;
    }

    // 题库题在作业内只更新快照，不回写题库资产（TD31）
    const nextItem = buildConfiguredBankQuestion(editorPayload, current);
    configuredQuestions.value = resequenceConfiguredQuestions(
      configuredQuestions.value.map(item => (item.localId === current.localId ? nextItem : item)),
    );
    ElMessage.success('题库题配置已更新（仅作用于本作业）');
  } else {
    const nextItem = buildConfiguredInlineQuestion(editorPayload, current);
    if (current) {
      configuredQuestions.value = resequenceConfiguredQuestions(
        configuredQuestions.value.map(item => (item.localId === current.localId ? nextItem : item)),
      );
    } else {
      configuredQuestions.value = resequenceConfiguredQuestions([...configuredQuestions.value, nextItem]);
    }
    ElMessage.success(current ? '内联题已更新' : '内联题已加入当前作业配置');
  }

  questionDialogVisible.value = false;
  activeConfiguredQuestionLocalId.value = null;
};

/** 把配置清单转换为新增/更新接口共用的题目载荷 */
const buildQuestionSavePayload = (item: ConfiguredQuestionItem): SaveHomeworkQuestionRequest => ({
  type: normalizeQuestionType(item.questionType),
  stem: item.stem.trim(),
  questionScore: Number(item.score),
  optionsJson: item.optionsJson?.trim()
    ? item.optionsJson
    : item.options?.length
      ? JSON.stringify(item.options.map(option => ({ key: option.key, content: option.label })))
      : null,
  answerJson: item.answerJson?.trim() || '[]',
  analysisText: item.analysisText ?? '',
  scoringConfigJson: item.scoringConfigJson ?? null,
  sortOrder: Number(item.sortOrder),
});

/**
 * 增量同步作业题目：先删除被移除的题，再按“有 id 走 PUT、无 id 走新增”的顺序落库。
 *
 * <p>任一条失败立即中止并抛出，已有的本地配置保持不变；已成功删除/新增的 id 会即时回写到
 * {@link originalQuestionIds}，便于教师修复后重试而不重复操作。</p>
 */
const persistConfiguredQuestions = async (homeworkId: number) => {
  const currentIds = new Set(
    configuredQuestions.value
      .map(item => item.homeworkQuestionId)
      .filter((id): id is number => typeof id === 'number'),
  );
  const toDelete = originalQuestionIds.value.filter(id => !currentIds.has(id));

  for (const homeworkQuestionId of toDelete) {
    await deleteHomeworkQuestion(homeworkId, homeworkQuestionId);
    originalQuestionIds.value = originalQuestionIds.value.filter(id => id !== homeworkQuestionId);
  }

  for (const [index, item] of configuredQuestions.value.entries()) {
    try {
      const payload = buildQuestionSavePayload(item);
      if (!Number.isFinite(payload.questionScore) || !Number.isFinite(payload.sortOrder)) {
        throw new Error('配置数据无效，请重新编辑后再试');
      }

      if (item.homeworkQuestionId) {
        await updateHomeworkQuestion(homeworkId, item.homeworkQuestionId, payload);
        continue;
      }

      if (item.sourceType === 'BANK') {
        const questionId = Number(item.questionBankId);
        if (!Number.isFinite(questionId)) {
          throw new Error('未绑定题库题目');
        }

        const fromBankPayload: AddHomeworkQuestionFromBankRequest = {
          questionId,
          sortOrder: payload.sortOrder,
          questionScore: payload.questionScore,
        };
        const created = await addHomeworkQuestionFromBank(homeworkId, fromBankPayload);
        item.homeworkQuestionId = created.id;
      } else {
        const created = await addInlineHomeworkQuestion(homeworkId, payload);
        item.homeworkQuestionId = created.id;
      }

      if (typeof item.homeworkQuestionId === 'number') {
        originalQuestionIds.value = [...originalQuestionIds.value, item.homeworkQuestionId];
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '保存失败';
      throw new Error(`第 ${index + 1} 题保存失败：${message}`);
    }
  }
};

/** 汇总复制结果提示，失败不回滚作业保存 */
const copyInlineQuestionsAfterSave = async () => {
  if (!saveToQuestionBank.value) {
    return;
  }

  const candidates = configuredQuestions.value.filter(
    item => item.sourceType === 'INLINE' && typeof item.homeworkQuestionId === 'number',
  );
  if (!candidates.length) {
    return;
  }

  const createdCodes: string[] = [];
  const duplicateIds: number[] = [];
  const failures: string[] = [];

  for (const item of candidates) {
    try {
      const result = await copyHomeworkQuestionToBank(item.homeworkQuestionId as number, {});
      if (result.created) {
        createdCodes.push(result.question.code);
      }
      if (result.duplicateQuestionId) {
        duplicateIds.push(result.duplicateQuestionId);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '复制失败';
      failures.push(`${item.stem || item.localId}：${message}`);
    }
  }

  if (createdCodes.length) {
    ElMessage.success(`已复制 ${createdCodes.length} 道内联题到题库：${createdCodes.join('、')}`);
  }
  if (duplicateIds.length) {
    ElMessage.warning(`题库已有相同题目，可前往题库查看：ID ${duplicateIds.join('、')}`);
  }
  if (failures.length) {
    ElMessage.error(`部分题目复制失败：${failures.join('；')}`);
  }
};

/** 配置行“复制到题库”：失败重试与后续手动沉淀的唯一入口 */
const copyConfiguredQuestionToBank = async (item: ConfiguredQuestionItem) => {
  if (item.sourceType !== 'INLINE') {
    return;
  }
  if (typeof item.homeworkQuestionId !== 'number') {
    ElMessage.warning('请先保存作业，保存成功后才能复制到题库');
    return;
  }

  try {
    const result: CopyQuestionToBankResult = await copyHomeworkQuestionToBank(item.homeworkQuestionId, {});
    if (!result.created) {
      ElMessage.info('已保存到题库');
      return;
    }
    ElMessage.success(`已复制到题库：${result.question.code}`);
    if (result.duplicateQuestionId) {
      ElMessage.warning('题库已有相同题目');
    }
  } catch {
    // 错误提示已由统一请求拦截器呈现
  }
};

const submitForm = async () => {
  if (!form.title.trim()) {
    ElMessage.warning('请输入作业标题');
    return;
  }
  if (!form.classId) {
    ElMessage.warning('请选择所属班级');
    return;
  }
  // 新建必填：学科列表为空或加载失败时本地拦截，不带 subjectId=0 提交
  if (!editingId.value && !form.subjectId) {
    ElMessage.warning('请先在学科管理中启用至少一个 ACTIVE 学科');
    return;
  }
  if (rejectEmptyNamedTarget()) {
    return;
  }

  submitting.value = true;
  try {
    const payload = buildPayload();

    if (editingId.value) {
      // 先落题目再落作业状态，允许同一次保存完成 DRAFT → PUBLISHED 与题目修改
      // 已关闭作业的题目不可变更，跳过题目写入避免命中锁定规则
      if (originalStatus.value !== ACTIVITY_STATUS.CLOSED) {
        await persistConfiguredQuestions(editingId.value);
      }
      await updateHomework(editingId.value, buildUpdatePayload(payload));
      await copyInlineQuestionsAfterSave();
      ElMessage.success(`作业已保存，题目共 ${configuredQuestions.value.length} 道`);
    } else {
      // 新建时先以草稿落库，题目写入后再更新为目标状态
      const created = await createHomework({ ...payload, status: ACTIVITY_STATUS.DRAFT });
      if (!created.id) {
        throw new Error('作业创建失败：未返回作业 ID');
      }
      await persistConfiguredQuestions(created.id);
      if (payload.status !== ACTIVITY_STATUS.DRAFT) {
        await updateHomework(created.id, payload);
      }
      await copyInlineQuestionsAfterSave();
      ElMessage.success(`作业已创建，题目共 ${configuredQuestions.value.length} 道`);
    }

    dialogVisible.value = false;
    resetForm();
    await fetchHomeworks();
  } catch (error) {
    // 接口错误已由统一请求拦截器提示，这里只补充本地组装出的题目保存错误
    if (!(error instanceof ApiError)) {
      ElMessage.error(error instanceof Error ? error.message : '保存失败，请稍后重试');
    }
  } finally {
    submitting.value = false;
  }
};

const toggleStatus = async (row: HomeworkListItem) => {
  // 目标态固定为 DRAFT → PUBLISHED、PUBLISHED → CLOSED，CLOSED 不再提供状态操作。
  if (row.status !== ACTIVITY_STATUS.DRAFT && row.status !== ACTIVITY_STATUS.PUBLISHED) return;
  const nextStatus: HomeworkStatus = row.status === ACTIVITY_STATUS.DRAFT ? ACTIVITY_STATUS.PUBLISHED : ACTIVITY_STATUS.CLOSED;
  await changeHomeworkStatus(row.id, { status: nextStatus });
  ElMessage.success(nextStatus === ACTIVITY_STATUS.PUBLISHED ? '作业已发布' : '作业已关闭');
  await fetchHomeworks();
};

const releaseScores = async (row: HomeworkListItem) => {
  await releaseHomeworkScores(row.id);
  ElMessage.success('作业成绩已发布');
  await fetchHomeworks();
};

const copy = async (row: HomeworkListItem) => {
  if (copyingId.value !== null) return;
  copyingId.value = row.id;
  try {
    const created = await copyHomework(row.id);
    ElMessage.success('已复制为草稿');
    await fetchHomeworks();
    const target = rows.value.find(item => item.id === created.id) ?? ({ id: created.id } as HomeworkListItem);
    await openEditDialog(target);
  } catch {
    // 错误提示由统一请求拦截器呈现，失败不跳页
  } finally {
    copyingId.value = null;
  }
};

const goSubmissions = (homeworkId: number) => {
  router.push(`/teacher/homeworks/${homeworkId}/submissions`);
};

const statusOf = (status: string) => resolveStatusPresentation({ module: 'homework', kind: 'activity', scene: 'teacher', status });

const statusLabel = (status: HomeworkStatus) => (status ? statusOf(status).label : '未知');

const dueHint = (value?: string | null) => {
  if (!value) return '未设置截止时间';
  const dueTime = new Date(value).getTime();
  if (Number.isNaN(dueTime)) return '截止时间待确认';

  const diff = dueTime - Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const days = Math.ceil(Math.abs(diff) / dayMs);

  if (diff < 0) {
    return `已截止 ${days} 天`;
  }
  if (days <= 1) {
    return '24 小时内截止';
  }
  return `${days} 天后截止`;
};

/** 计划满分 = Σ 每题配置分值；只做展示，不参与提交 */
const planTotalScore = computed(() => sumPlanTotalScore(configuredQuestions.value, item => item.score));

const homeworkAdapter = taskAdapterOf('HOMEWORK');
const workbenchHandlers = {
  steps: () => {},
  viewResult: (row: TaskRowVM) => goSubmissions(Number(row.id)),
  edit: (row: TaskRowVM) => openEditDialog(row.raw as HomeworkListItem),
  copy: (row: TaskRowVM) => copy(row.raw as HomeworkListItem),
  publish: (row: TaskRowVM) => toggleStatus(row.raw as HomeworkListItem),
  close: (row: TaskRowVM) => toggleStatus(row.raw as HomeworkListItem),
};
const p = usePagedList<TaskRowVM>({
  fetch: async query => {
    const result = await listTeacherHomeworks(query);
    rows.value = result.list;
    return { list: result.list.map(row => homeworkAdapter.adapt(row)), total: result.total };
  },
  defaultSortBy: 'id',
});
const workbench = {
  rows: p.rows,
  classOptions: computed(() => classOptions.value.map(item => ({ id: item.id, label: item.name }))),
  meta: computed<WorkbenchMeta>(() => {
    const now = Date.now();
    const currentRows = p.rows.value;
    return {
      total: p.total.value,
      filtered: p.total.value,
      draft: currentRows.filter(row => row.status === ACTIVITY_STATUS.DRAFT).length,
      inProgress: currentRows.filter(row => {
        if (row.status !== ACTIVITY_STATUS.PUBLISHED) return false;
        const start = row.startAt ? Date.parse(row.startAt) : NaN;
        const end = row.endAt ? Date.parse(row.endAt) : NaN;
        if (Number.isFinite(start) && start > now) return false;
        if (Number.isFinite(end) && end < now) return false;
        return true;
      }).length,
      submissions: currentRows.reduce((sum, row) => sum + (row.submissionCount ?? 0), 0),
      hint: `当前筛选 ${p.total.value} 条 / 共 ${p.total.value} 条`,
    };
  }),
  actionsOf: (row: TaskRowVM) => taskActionStrategyOf('HOMEWORK', row.status, workbenchHandlers).actions,
  refresh: p.load,
};

onMounted(async () => {
  await Promise.allSettled([fetchClasses(), fetchSubjects()]);
  resetForm();
  await fetchHomeworks();
});

  return { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, computed, onMounted, reactive, ref, useRouter, ElMessage, listClasses, addHomeworkQuestionFromBank, addInlineHomeworkQuestion, changeHomeworkStatus, copyHomework, copyHomeworkQuestionToBank, createHomework, deleteHomeworkQuestion, getTeacherHomeworkDetail, listTeacherHomeworks, releaseHomeworkScores, updateHomework, updateHomeworkQuestion, QuestionConfigList, QuestionEditorDialog, QuestionPickerDialog, ApiError, buildQuestionPayloadFromDraft, normalizeQuestionType, router, loading, submitting, copyingId, questionSubmitting, detailLoading, dialogVisible, pickerVisible, questionDialogVisible, editingId, originalStatus, rows, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, configuredQuestions, planTotalScore, originalQuestionIds, saveToQuestionBank, questionEditorMode, activeConfiguredQuestionLocalId, form, editingSubmissionCount, currentConfiguredQuestion, questionContentLocked, questionReorderLocked, questionLockHint, currentEditorQuestion, questionDialogDescription, questionDialogSubmitText, fetchHomeworks, fetchClasses, resetForm, resetFilters, buildPayload, openCreateDialog, openEditDialog, buildConfiguredInlineQuestion, buildConfiguredBankQuestion, openQuestionPicker, openInlineQuestionEditor, applyPickedQuestions, handleConfiguredQuestionsReorder, handleConfiguredQuestionScoreChange, removeConfiguredQuestion, editConfiguredQuestion, submitConfiguredQuestion, buildQuestionSavePayload, persistConfiguredQuestions, copyInlineQuestionsAfterSave, copyConfiguredQuestionToBank, copy, submitForm, toggleStatus, releaseScores, goSubmissions, statusLabel, dueHint, subjectOptions, fetchSubjects, workbench, p };
}

export type HomeworksState = ReturnType<typeof useHomeworks>;
export const HomeworksKey: InjectionKey<HomeworksState> = Symbol('HomeworksState');
