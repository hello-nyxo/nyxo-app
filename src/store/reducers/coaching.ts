import { createSlice, PayloadAction } from '@reduxjs/toolkit'

type State = {
  completedLessons: string[]
  /** lessonSlug -> questionId -> chosen answer score */
  quizAnswers: Record<string, Record<string, number>>
}

const initialState: State = {
  completedLessons: [],
  quizAnswers: {}
}

const coachingSlice = createSlice({
  name: 'coaching',
  initialState,
  reducers: {
    answerQuizQuestion: (
      state,
      action: PayloadAction<{
        lessonSlug: string
        questionId: string
        score: number
      }>
    ) => {
      const { lessonSlug, questionId, score } = action.payload
      if (!state.quizAnswers) state.quizAnswers = {}
      if (!state.quizAnswers[lessonSlug]) state.quizAnswers[lessonSlug] = {}
      state.quizAnswers[lessonSlug][questionId] = score
    },
    toggleLessonComplete: (state, action: PayloadAction<string>) => {
      const slug = action.payload
      if (state.completedLessons.includes(slug)) {
        state.completedLessons = state.completedLessons.filter(
          (entry) => entry !== slug
        )
      } else {
        state.completedLessons.push(slug)
      }
    }
  }
})

export const { toggleLessonComplete, answerQuizQuestion } =
  coachingSlice.actions

export default coachingSlice.reducer
