import type { Component } from 'vue';
import { SURVEY_QUESTION_TYPE } from '@/types/enums';
import SingleChoiceRenderer from './SingleChoiceRenderer.vue';
import MultiChoiceRenderer from './MultiChoiceRenderer.vue';
import TextRenderer from './TextRenderer.vue';
import UnknownQuestionRenderer from './UnknownQuestionRenderer.vue';

/** D18：新题型只加注册表项，未注册类型只读展示占位而不白屏。 */
export const questionRenderers: Record<string, Component> = {
  [SURVEY_QUESTION_TYPE.SINGLE]: SingleChoiceRenderer,
  [SURVEY_QUESTION_TYPE.MULTI]: MultiChoiceRenderer,
  [SURVEY_QUESTION_TYPE.TEXT]: TextRenderer,
};

export const resolveRenderer = (type: string): Component => questionRenderers[type] ?? UnknownQuestionRenderer;

export { UnknownQuestionRenderer };
