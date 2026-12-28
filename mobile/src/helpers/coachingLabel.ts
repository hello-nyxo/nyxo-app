import translate from '@config/i18n'
import { weekNumber } from './access'

export function coachingLabel(order: number) {
  return order === 1
    ? translate('COACHING_INTRODUCTION')
    : translate('COACHING_WEEK_N', { week: weekNumber(order) })
}
