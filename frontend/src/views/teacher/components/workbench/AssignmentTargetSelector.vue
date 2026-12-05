<script setup lang="ts">
import AppEmptyState from '@/components/ui/AppEmptyState.vue'
import { ASSIGNMENT_TARGET_TYPE } from '@/types/enums'
import type { AssignmentTargetType } from '@/types/enums'
import type { ClassStudentOption } from '@/types/class'

withDefaults(
  defineProps<{
    classId: number | null
    targetType: AssignmentTargetType
    studentIds: number[]
    students: ClassStudentOption[]
    disabled?: boolean
    loading?: boolean
    error?: string | null
  }>(),
  { disabled: false, loading: false, error: null },
)

const emit = defineEmits<{
  'update:targetType': [value: AssignmentTargetType]
  'update:studentIds': [value: number[]]
  retry: []
}>()

const handleTargetType = (value: unknown) => {
  emit('update:targetType', value as AssignmentTargetType)
}

const handleStudentIds = (value: unknown) => {
  emit('update:studentIds', (value ?? []) as number[])
}
</script>

<template>
  <el-form-item label="布置对象">
    <div class="assignment-target">
      <el-radio-group
        :model-value="targetType"
        :disabled="disabled"
        @update:model-value="handleTargetType"
      >
        <el-radio :value="ASSIGNMENT_TARGET_TYPE.CLASS">整班</el-radio>
        <el-radio :value="ASSIGNMENT_TARGET_TYPE.STUDENT">班内学生</el-radio>
      </el-radio-group>

      <div v-if="targetType === ASSIGNMENT_TARGET_TYPE.STUDENT" class="assignment-target__students">
        <AppEmptyState
          v-if="error"
          tone="error"
          title="学生列表加载失败"
          :description="error"
        >
          <template #actions>
            <el-button type="primary" @click="emit('retry')">重试</el-button>
          </template>
        </AppEmptyState>
        <AppEmptyState
          v-else-if="!loading && students.length === 0"
          title="暂无学生"
          description="该班暂无学生"
        />
        <el-select
          v-else
          :key="classId"
          :model-value="studentIds"
          multiple
          filterable
          :loading="loading"
          :disabled="disabled"
          placeholder="请选择本班学生"
          @update:model-value="handleStudentIds"
        >
          <el-option
            v-for="student in students"
            :key="student.id"
            :label="`${student.name}（${student.studentNo}）`"
            :value="student.id"
          />
        </el-select>
      </div>
    </div>
  </el-form-item>
</template>

<style scoped>
.assignment-target {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.assignment-target__students {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
</style>
