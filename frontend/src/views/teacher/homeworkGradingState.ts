import { SUBMISSION_STATUS } from '@/types/enums'
import type { HomeworkQuestionItem } from '@/types/homework'
import { questionTypeKindOf } from './components/scoringStrategies'

export function isPureObjectiveHomework(questions: readonly HomeworkQuestionItem[]): boolean {
  return questions.length > 0 && questions.every(question => questionTypeKindOf(question.type) === 'AUTO')
}

export function canFinalizeObjectiveHomework(
  status: string | null | undefined,
  questions: readonly HomeworkQuestionItem[],
): boolean {
  return status === SUBMISSION_STATUS.SUBMITTED && isPureObjectiveHomework(questions)
}
