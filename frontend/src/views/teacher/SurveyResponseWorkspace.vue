<template>
  <SurveyResponseWorkspacePanel />
</template>

<script setup lang="ts">
import { provide } from 'vue';
import SurveyResponseWorkspacePanel from '@/views/teacher/components/survey/SurveyResponseWorkspacePanel.vue';
import {
  SurveyResponseWorkspaceKey,
  useSurveyResponseWorkspace,
} from '@/composables/useSurveyResponseWorkspace';

provide(SurveyResponseWorkspaceKey, useSurveyResponseWorkspace());
</script>
