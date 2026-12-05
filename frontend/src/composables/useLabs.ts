import { ACTIVITY_STATUS, ASSIGNMENT_TARGET_TYPE, SCORE_VISIBILITY_MODE, type AssignmentTargetType } from '@/types/enums';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { listClasses, listClassStudents } from '@/api/classes';
import { listSubjects } from '@/api/admin';
import type { AdminSubject } from '@/types/admin';
import { uploadMaterial } from '@/api/materials';
import { changeTeacherLabStatus, copyTeacherLab, createTeacherLab, listTeacherLabs, updateTeacherLab } from '@/api/labs';
import type { ClassStudentOption, TeachingClass } from '@/types/class';
import type { UploadMaterialPayload } from '@/types/material';
import { LAB_EXPERIMENT_TYPE_LABELS, type CreateLabPayload, type LabItem, type LabStatus } from '@/types/lab';
import { usePagedList } from '@/composables/usePagedList';
import { taskActionStrategyOf } from '@/views/teacher/components/workbench/taskActionStrategies';
import { taskAdapterOf } from '@/views/teacher/components/workbench/taskAdapters';
import type { TaskRowVM, WorkbenchMeta } from '@/views/teacher/components/workbench/types';
import { resolveStatusPresentation } from '@/components/ui/statusPresentation';
import { formatDateTime } from '@/utils/format';
import type { InjectionKey } from 'vue';

export function useLabs() {
const router = useRouter();
const loading = ref(false);
const submitting = ref(false);
const createDialogVisible = ref(false);
const editingId = ref<number | null>(null);
const rows = ref<LabItem[]>([]);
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
const uploadingGuidance = ref(false);

type CreateMode = 'blank' | 'copy';

const createMode = ref<CreateMode>('blank');
const sourceLabId = ref<number | null>(null);

const experimentTypeOptions = Object.entries(LAB_EXPERIMENT_TYPE_LABELS).map(([value, label]) => ({
  value: Number(value),
  label,
}));

type LabCreateForm = Omit<CreateLabPayload, 'classId' | 'targetType' | 'studentIds'> & {
  classId?: number;
  targetType: AssignmentTargetType;
  studentIds: number[];
};

const createForm = reactive<LabCreateForm>({
  title: '',
  description: '',
  experimentContent: '',
  experimentType: 1,
  classId: undefined,
  status: ACTIVITY_STATUS.DRAFT,
  materialId: null,
  summaryRequired: false,
  materialTitle: '',
  materialFileName: '',
  materialDownloadUrl: '',
  startAt: undefined,
  dueAt: undefined,
  scoreVisibilityMode: SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM,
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
  if (!classId || createForm.targetType !== ASSIGNMENT_TARGET_TYPE.STUDENT) {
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
  () => [createForm.classId, createForm.targetType] as const,
  ([classId, targetType]) => {
    if (hydratingTarget.value) return;
    createForm.studentIds = [];
    clearClassStudents();
    if (typeof classId === 'number' && targetType === ASSIGNMENT_TARGET_TYPE.STUDENT) {
      void loadClassStudents(classId);
    }
  },
  { immediate: true, flush: 'sync' },
);

const targetFieldsOf = () => ({
  targetType: createForm.targetType,
  studentIds: createForm.targetType === ASSIGNMENT_TARGET_TYPE.CLASS ? [] : [...createForm.studentIds],
});

/** 点名布置没有学生时不能静默按整班保存。 */
const rejectEmptyNamedTarget = () => {
  if (createForm.targetType !== ASSIGNMENT_TARGET_TYPE.STUDENT || createForm.studentIds.length > 0) {
    return false;
  }
  ElMessage.warning(classStudentsError.value || '请至少选择 1 名学生');
  return true;
};

// 复制模式：源实验从当前台账行直接取（stepCount/materialId/summaryRequired 等预览字段均在行内），不额外请求
const sourceLab = computed(() => rows.value.find(row => row.id === sourceLabId.value) ?? null);

// 与服务端 resolveCopyTitle 同一规则：base 截到 26 字 + 「（副本）」，总长 ≤ 30
const copyDefaultTitle = (sourceTitle: string) => {
  const suffix = '（副本）';
  const maxBase = 30 - suffix.length;
  const base = sourceTitle.length > maxBase ? sourceTitle.slice(0, maxBase) : sourceTitle;
  return base + suffix;
};

const sourceLabLabel = (row: LabItem) =>
  `${row.title} · ${row.className || '未绑定班级'} · ${statusLabel(row.status)} · ${row.stepCount ?? 0} 个题项`;

const handleSourceLabChange = (id: number) => {
  const source = rows.value.find(row => row.id === id);
  if (!source) {
    return;
  }
  createForm.title = copyDefaultTitle(source.title);
  // 目标班级优先沿用源班级（当前仍任教时），否则落到第一个任教班级
  const sourceClassAvailable = classOptions.value.some(item => item.id === source.classId);
  createForm.classId = sourceClassAvailable ? source.classId : classOptions.value[0]?.id;
  createForm.status = ACTIVITY_STATUS.DRAFT;
};

const fetchData = async () => {
  loading.value = true;
  try {
    await p.load();
    rows.value = p.rows.value.map(row => row.raw as LabItem);
  } finally {
    loading.value = false;
  }
};

const resetCreateForm = () => {
  createForm.title = '';
  createForm.description = '';
  createForm.experimentContent = '';
  createForm.experimentType = 1;
  createForm.targetType = ASSIGNMENT_TARGET_TYPE.CLASS;
  createForm.studentIds = [];
  createForm.classId = classOptions.value[0]?.id;
  createForm.status = ACTIVITY_STATUS.DRAFT;
  createForm.materialId = null;
  createForm.materialTitle = '';
  createForm.materialFileName = '';
  createForm.materialDownloadUrl = '';
  createForm.summaryRequired = false;
  createForm.startAt = undefined;
  createForm.dueAt = undefined;
  createForm.scoreVisibilityMode = SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM;
  createForm.subjectId = subjectOptions.value[0]?.id ?? 0;
  targetLocked.value = false;
  clearClassStudents();
  editingId.value = null;
};

const resetFilters = () => {
  p.setFilter('keyword', '');
  p.setFilter('status', undefined);
  p.setFilter('classId', undefined);
  p.setFilter('deadlineBucket', undefined);
  void p.onFilterChange();
};

const fetchClasses = async () => {
  const result = await listClasses();
  classOptions.value = result.list;
};

const openCreateDialog = () => {
  resetCreateForm();
  createMode.value = 'blank';
  sourceLabId.value = null;
  createDialogVisible.value = true;
};

const openEditDialog = (row: LabItem) => {
  editingId.value = row.id;
  // 编辑态强制空白模式：不显示创建方式切换，复制语义不适用于已存在实验
  createMode.value = 'blank';
  sourceLabId.value = null;
  createForm.title = row.title;
  createForm.description = row.description;
  createForm.experimentContent = row.experimentContent || '';
  createForm.experimentType = row.experimentType || 1;
  hydratingTarget.value = true;
  try {
    createForm.classId = row.classId;
    createForm.targetType = row.targetType ?? ASSIGNMENT_TARGET_TYPE.CLASS;
    createForm.studentIds = [...(row.studentIds ?? [])];
    targetLocked.value = Boolean(row.targetLocked);
    if (createForm.targetType === ASSIGNMENT_TARGET_TYPE.STUDENT && createForm.classId) {
      void loadClassStudents(createForm.classId);
    } else {
      clearClassStudents();
    }
  } finally {
    hydratingTarget.value = false;
  }
  createForm.status = row.status;
  createForm.materialId = row.materialId || null;
  createForm.materialTitle = row.materialTitle || '';
  createForm.materialFileName = row.materialFileName || '';
  createForm.materialDownloadUrl = row.materialDownloadUrl || '';
  createForm.summaryRequired = Boolean(row.summaryRequired);
  createForm.startAt = row.startAt || undefined;
  createForm.dueAt = row.dueAt || undefined;
  createForm.scoreVisibilityMode = row.scoreVisibilityMode || SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM;
  // 详情不含 subjectId；编辑态默认「保持原值」，用户主动改选才提交新值
  createForm.subjectId = 0;
  createDialogVisible.value = true;
};

const experimentTypeLabel = (value?: number | null) => LAB_EXPERIMENT_TYPE_LABELS[value || 1] || `类型 ${value}`;

const handleGuidanceSelected = async (uploadFile: { raw?: File }) => {
  const rawFile = uploadFile.raw;
  if (!rawFile) {
    return;
  }
  // 上传指导文件是独立的「新建资料」动作，不能复用编辑态的「保持原值」0
  const guidanceSubjectId = createForm.subjectId || subjectOptions.value[0]?.id || 0;
  if (!guidanceSubjectId) {
    ElMessage.warning('请先在学科管理中启用至少一个 ACTIVE 学科');
    return;
  }

  uploadingGuidance.value = true;
  try {
    const payload: UploadMaterialPayload = {
      title: `${createForm.title.trim() || '实验'}指导文件`,
      category: 'LAB_GUIDE',
      description: createForm.description.trim() || '实验指导文件',
      visibility: 'ALL',
      subjectId: guidanceSubjectId,
      file: rawFile,
    };
    const material = await uploadMaterial(payload);
    createForm.materialId = material.id;
    createForm.materialTitle = material.title;
    createForm.materialFileName = material.fileName;
    createForm.materialDownloadUrl = material.downloadUrl;
    ElMessage.success('实验指导上传成功');
  } finally {
    uploadingGuidance.value = false;
  }
};

const clearGuidance = () => {
  createForm.materialId = null;
  createForm.materialTitle = '';
  createForm.materialFileName = '';
  createForm.materialDownloadUrl = '';
};

const submitCreate = async () => {
  // 复制模式：只传 目标班级/新名称/发布状态，其余字段由服务端从源实验复制
  if (createMode.value === 'copy' && !editingId.value) {
    if (!sourceLabId.value) {
      ElMessage.warning('请选择源实验');
      return;
    }
    if (!createForm.classId) {
      ElMessage.warning('请选择目标班级');
      return;
    }
    if (!createForm.title.trim()) {
      ElMessage.warning('请输入新实验名称');
      return;
    }
    if (createForm.status === ACTIVITY_STATUS.PUBLISHED && (sourceLab.value?.stepCount ?? 0) === 0) {
      ElMessage.warning('源实验没有题项，不能直接发布');
      return;
    }
    if (rejectEmptyNamedTarget()) {
      return;
    }

    submitting.value = true;
    try {
      const copied = await copyTeacherLab(sourceLabId.value, {
        classId: createForm.classId,
        title: createForm.title.trim(),
        status: createForm.status,
        ...targetFieldsOf(),
      });
      ElMessage.success(`实验复制成功，共 ${copied.stepCount ?? 0} 个题项`);
      createDialogVisible.value = false;
      await fetchData();
    } finally {
      submitting.value = false;
    }
    return;
  }

  if (!createForm.title.trim()) {
    ElMessage.warning('请输入实验名称');
    return;
  }
  if (!createForm.classId) {
    ElMessage.warning('请选择所属班级');
    return;
  }
  if (createForm.startAt && createForm.dueAt && new Date(createForm.startAt) >= new Date(createForm.dueAt)) {
    ElMessage.warning('开始时间必须早于结束时间');
    return;
  }
  if (createForm.scoreVisibilityMode === SCORE_VISIBILITY_MODE.AFTER_DEADLINE && !createForm.dueAt) {
    ElMessage.warning('请先设置实验结束时间');
    return;
  }
  // 新建必填：学科列表为空或加载失败时本地拦截，不带 subjectId=0 提交
  if (!editingId.value && !createForm.subjectId) {
    ElMessage.warning('请先在学科管理中启用至少一个 ACTIVE 学科');
    return;
  }
  if (rejectEmptyNamedTarget()) {
    return;
  }

  submitting.value = true;
  try {
    const payload: CreateLabPayload = {
      title: createForm.title.trim(),
      description: createForm.description.trim(),
      experimentContent: createForm.experimentContent.trim(),
      experimentType: createForm.experimentType || 1,
      classId: createForm.classId,
      status: createForm.status,
      materialId: createForm.materialId,
      summaryRequired: createForm.summaryRequired,
      startAt: createForm.startAt,
      dueAt: createForm.dueAt,
      scoreVisibilityMode: createForm.scoreVisibilityMode,
      subjectId: createForm.subjectId,
      ...targetFieldsOf(),
    };

    if (editingId.value) {
      // 编辑态选中「保持原值」时省略 subjectId，避免覆盖历史 NULL / 原学科
      const { subjectId: _omitted, ...rest } = payload;
      await updateTeacherLab(editingId.value, createForm.subjectId ? payload : rest);
      ElMessage.success('实验更新成功');
    } else {
      await createTeacherLab(payload);
      ElMessage.success('实验创建成功');
    }
    createDialogVisible.value = false;
    await fetchData();
  } finally {
    submitting.value = false;
  }
};

const goSteps = (labId: number) => {
  router.push(`/teacher/labs/${labId}/steps`);
};

const goResult = (labId: number) => {
  router.push({ name: 'teacher-lab-submission-overview', params: { labId } });
};

const goBlankRegrade = (labId: number) => {
  router.push(`/teacher/labs/${labId}/blank-regrade/batch`);
};

const toggleStatus = async (row: LabItem) => {
  const nextStatus: LabStatus = row.status === ACTIVITY_STATUS.PUBLISHED ? ACTIVITY_STATUS.CLOSED : ACTIVITY_STATUS.PUBLISHED;
  if (nextStatus === ACTIVITY_STATUS.PUBLISHED && (row.stepCount ?? 0) === 0) {
    ElMessage.warning('请先配置至少 1 个题项');
    return;
  }
  await changeTeacherLabStatus(row.id, { status: nextStatus });
  ElMessage.success(nextStatus === ACTIVITY_STATUS.PUBLISHED ? '实验已发布' : '实验已关闭');
  await fetchData();
};

const statusOf = (status: string) => resolveStatusPresentation({ module: 'lab', kind: 'activity', scene: 'teacher', status });

const statusLabel = (status: LabStatus) => (status ? statusOf(status).label : '未知');

const scoreVisibilityLabel = (mode?: string | null) => {
  if (mode === SCORE_VISIBILITY_MODE.IMMEDIATE) return '即时出分';
  if (mode === SCORE_VISIBILITY_MODE.AFTER_TEACHER_CONFIRM) return '教师确认后可见';
  if (mode === SCORE_VISIBILITY_MODE.AFTER_DEADLINE) return '截止后可见';
  if (mode === SCORE_VISIBILITY_MODE.MANUAL_RELEASE) return '教师手动发布';
  return '成绩策略未标注';
};

const updatedLabel = (row: LabItem) => {
  const source = row.updatedAt || row.createdAt;
  return source ? `更新于 ${formatDateTime(source)}` : '暂无更新时间';
};

const labAdapter = taskAdapterOf('LAB');
const workbenchHandlers = {
  steps: (row: TaskRowVM) => goSteps(Number(row.id)),
  viewResult: (row: TaskRowVM) => goResult(Number(row.id)),
  edit: (row: TaskRowVM) => openEditDialog(row.raw as LabItem),
  publish: (row: TaskRowVM) => toggleStatus(row.raw as LabItem),
  close: (row: TaskRowVM) => toggleStatus(row.raw as LabItem),
};
const p = usePagedList<TaskRowVM>({
  fetch: async query => {
    const result = await listTeacherLabs(query);
    rows.value = result.list;
    return { list: result.list.map(row => labAdapter.adapt(row)), total: result.total };
  },
  defaultSortBy: 'createdAt',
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
      submissions: 0,
      hint: `当前筛选 ${p.total.value} 条 / 共 ${p.total.value} 条`,
    };
  }),
  actionsOf: (row: TaskRowVM) => taskActionStrategyOf('LAB', row.status, workbenchHandlers).actions,
  refresh: p.load,
};

onMounted(async () => {
  await Promise.allSettled([fetchClasses(), fetchSubjects()]);
  resetCreateForm();
  await fetchData();
});

  return { ACTIVITY_STATUS, SCORE_VISIBILITY_MODE, computed, onMounted, reactive, ref, useRouter, ElMessage, listClasses, uploadMaterial, changeTeacherLabStatus, copyTeacherLab, createTeacherLab, listTeacherLabs, updateTeacherLab, LAB_EXPERIMENT_TYPE_LABELS, router, loading, submitting, createDialogVisible, editingId, rows, classOptions, classStudents, classStudentsLoading, classStudentsError, targetLocked, loadClassStudents, uploadingGuidance, createMode, sourceLabId, experimentTypeOptions, createForm, sourceLab, copyDefaultTitle, sourceLabLabel, handleSourceLabChange, fetchData, resetCreateForm, resetFilters, fetchClasses, openCreateDialog, openEditDialog, experimentTypeLabel, handleGuidanceSelected, clearGuidance, submitCreate, goSteps, goResult, goBlankRegrade, toggleStatus, statusLabel, scoreVisibilityLabel, updatedLabel, subjectOptions, fetchSubjects, workbench, p };
}

export type LabsState = ReturnType<typeof useLabs>;
export const LabsKey: InjectionKey<LabsState> = Symbol('LabsState');
