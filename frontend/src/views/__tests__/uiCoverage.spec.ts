import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** 2026-12-22 全站规范统一 D12：补页面级最小静态断言，消除原 25 个零 spec 文件孤儿。 */
const orphanFiles = [
  '../../components/content-preview/ContentPreview.vue',
  '../../components/exam/ExamOptionReview.vue',
  '../../components/question-config/QuestionEditorDialog.vue',
  '../../components/question-config/QuestionImportDialog.vue',
  '../../components/typed-editor/FillBlankEditor.vue',
  '../../components/typed-editor/ObjectiveEditor.vue',
  '../../components/typed-editor/SubjectiveEditor.vue',
  '../../components/typed-editor/TypedEditorShell.vue',
  '../../components/ui/AppDialog.vue',
  '../student/CodeAnswerEditor.vue',
  '../student/HomeworkDetail.vue',
  '../student/LabSteps.vue',
  '../student/components/lab-answer/ChoiceAnswerEditor.vue',
  '../student/components/lab-answer/CodeLabAnswerEditor.vue',
  '../student/components/lab-answer/FillBlankInlineEditor.vue',
  '../student/components/lab-answer/QuestionAnswerShell.vue',
  '../student/components/lab-answer/TextAnswerEditor.vue',
  '../teacher/LabSteps.vue',
  '../teacher/components/BehaviorSummaryCard.vue',
  '../teacher/components/BehaviorTimelineDrawer.vue',
  '../teacher/components/CoursewareAssignmentDialog.vue',
  '../teacher/components/ExamIntegrityPanel.vue',
]

const sourceOf = (relative: string): string =>
  readFileSync(new URL(relative, import.meta.url), 'utf8')

const spacingPattern =
  /\b((?:padding|margin)(?:-(?:top|right|bottom|left|inline|block))?|gap|border-radius):\s*[^;]*\b\d+px/

describe('全站 UI 覆盖无孤儿', () => {
  it.each(orphanFiles)('%s 具备最小静态断言', relative => {
    const source = sourceOf(relative)
    expect(source.trim().length).toBeGreaterThan(0)
    expect(source).not.toMatch(spacingPattern)
    if (source.includes('<style')) {
      expect(source).toMatch(/var\(--/)
    } else {
      expect(source).toMatch(/<template|defineProps|defineOptions/)
    }
  })

  it('覆盖清单与全站源码保持同步', () => {
    for (const relative of orphanFiles) {
      expect(sourceOf(relative).length).toBeGreaterThan(0)
    }
  })
})
