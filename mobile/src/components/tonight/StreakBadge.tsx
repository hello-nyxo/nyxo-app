import { FC } from 'react'
import styled from 'styled-components/native'
import translate from '@config/i18n'
import { palette } from '@styles/themes'
import SfIcon from '@components/SfIcon'

type Props = {
  nights: number
}

/** "🔥 5 nights" — consecutive on-goal bedtimes. Amber when alive. */
const StreakBadge: FC<Props> = ({ nights }) => {
  const alive = nights > 0
  return (
    <Wrap $alive={alive}>
      <SfIcon
        name="flame.fill"
        size={13}
        tint={alive ? palette.amber : palette.textTertiary}
      />
      <Label $alive={alive}>
        {translate('STREAK.NIGHTS', { count: nights })}
      </Label>
    </Wrap>
  )
}

export default StreakBadge

const Wrap = styled.View<{ $alive: boolean }>`
  flex-direction: row;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 999px;
  background-color: ${({ $alive }) =>
    $alive ? 'rgba(245, 165, 36, 0.16)' : 'rgba(216, 208, 242, 0.08)'};
`

const Label = styled.Text<{ $alive: boolean }>`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 12px;
  font-variant: tabular-nums;
  color: ${({ theme, $alive }) =>
    $alive ? '#FFC466' : theme.TERTIARY_TEXT_COLOR};
`
