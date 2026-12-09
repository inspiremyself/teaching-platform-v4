<template>
  <div class="survey-target-selector">
    <div class="survey-target-selector__row">
      <label class="survey-target-selector__field app-filter-field--wide">
        <span>发布班级</span>
        <el-select
          :model-value="classIds"
          multiple
          clearable
          filterable
          placeholder="选择班级，可多选"
          :loading="classesLoading"
          @change="onClassChange"
        >
          <el-option v-for="item in classes" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
      </label>
      <label class="survey-target-selector__field app-filter-field--wide">
        <span>指定学生</span>
        <el-select
          :model-value="studentIds"
          multiple
          clearable
          filterable
          placeholder="切换班级后重新选择"
          :loading="studentsLoading"
          :disabled="!classIds.length"
          @change="onStudentChange"
        >
          <el-option
            v-for="item in students"
            :key="item.id"
            :label="`${item.name}（${item.studentNo}）`"
            :value="item.id"
          />
        </el-select>
      </label>
    </div>

    <div v-if="loadError" class="survey-target-selector__error">
      <span>{{ loadError }}</span>
      <el-button link type="primary" @click="reloadAddresses">重试</el-button>
    </div>
    <p class="survey-target-selector__hint">
      已选 {{ classIds.length }} 个班级、{{ studentIds.length }} 名学生；班级切走会清空已选学生。
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { listClassStudents, listClasses } from '@/api/classes';
import { fetchAllPages } from '@/utils/listQuery';
import { applyClassSelection, mergeClassTargets } from '@/utils/surveyForm';
import { SURVEY_TARGET_TYPE } from '@/types/enums';
import type { ClassStudentOption, TeachingClass } from '@/types/class';
import type { SurveyTargetView } from '@/types/survey';

const props = defineProps<{ modelValue: SurveyTargetView[] }>();
const emit = defineEmits<{ 'update:modelValue': [targets: SurveyTargetView[]] }>();

const classes = ref<TeachingClass[]>([]);
const students = ref<ClassStudentOption[]>([]);
const classIds = ref<number[]>([]);
const studentIds = ref<number[]>([]);
const classesLoading = ref(false);
const studentsLoading = ref(false);
const loadError = ref('');
/** 过期响应守卫：班级切换后自增，旧请求回包直接丢弃。 */
const generation = ref(0);

const targetSignature = (targets: SurveyTargetView[]): string =>
  JSON.stringify(targets.map(item => [item.targetType, item.targetId]).sort());

const syncFromModel = (targets: SurveyTargetView[]) => {
  const nextClassIds = targets
    .filter(item => item.targetType === SURVEY_TARGET_TYPE.CLASS)
    .map(item => item.targetId);
  const nextStudentIds = targets
    .filter(item => item.targetType === SURVEY_TARGET_TYPE.STUDENT)
    .map(item => item.targetId);
  classIds.value = nextClassIds;
  studentIds.value = nextStudentIds;
  void loadStudents(false);
};

watch(
  () => props.modelValue,
  targets => {
    if (targetSignature(targets) === targetSignature(mergeClassTargets(classIds.value, studentIds.value))) return;
    syncFromModel(targets);
  },
);

const emitTargets = () => {
  emit('update:modelValue', mergeClassTargets(classIds.value, studentIds.value));
};

const loadClasses = async () => {
  classesLoading.value = true;
  loadError.value = '';
  try {
    classes.value = await fetchAllPages(listClasses);
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '班级列表加载失败';
  } finally {
    classesLoading.value = false;
  }
};

const loadStudents = async (clearSelection = true) => {
  const currentGeneration = ++generation.value;
  if (clearSelection) studentIds.value = [];
  if (!classIds.value.length) {
    students.value = [];
    studentsLoading.value = false;
    emitTargets();
    return;
  }
  studentsLoading.value = true;
  try {
    const groups = await Promise.all(classIds.value.map(classId => listClassStudents(classId)));
    if (currentGeneration !== generation.value) return;
    const seen = new Set<number>();
    students.value = groups.flat().filter(item => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  } catch (error) {
    if (currentGeneration !== generation.value) return;
    loadError.value = error instanceof Error ? error.message : '班级学生加载失败';
    ElMessage.error(loadError.value);
  } finally {
    if (currentGeneration === generation.value) {
      studentsLoading.value = false;
    }
  }
};

const onClassChange = (value: unknown) => {
  const nextClassIds = Array.isArray(value) ? value.map(Number).filter(Number.isFinite) : [];
  const result = applyClassSelection(classIds.value, nextClassIds);
  classIds.value = nextClassIds;
  if (!result.changed) return;
  // 班级变化立即丢弃旧学生选择与在途请求，避免保存过期目标。
  generation.value += 1;
  studentIds.value = [];
  emitTargets();
  void loadStudents();
};

const onStudentChange = (value: unknown) => {
  studentIds.value = Array.isArray(value) ? value.map(Number).filter(Number.isFinite) : [];
  emitTargets();
};

const reloadAddresses = () => {
  void loadClasses();
  void loadStudents();
};

onMounted(() => {
  void loadClasses();
  if (props.modelValue.length) syncFromModel(props.modelValue);
});
</script>

<style scoped>
.survey-target-selector {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.survey-target-selector__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--space-4) * 16 + var(--space-1))), var(--survey-max-option)));
  gap: var(--space-4);
}

.survey-target-selector__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.survey-target-selector__hint,
.survey-target-selector__error {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
}

.survey-target-selector__error {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-danger-strong);
}
</style>
