import { FC } from 'react'
import styled from 'styled-components/native'
import SfIcon from '@components/SfIcon'

type Tone = 'violet' | 'amber' | 'pink' | 'neutral'

type Props = {
  /** Already-translated text */
  label: string
  icon?: string
  tone?: Tone
}

const tones = {
  violet: { bg: 'rgba(139, 124, 246, 0.18)', fg: '#B9AEFF' },
  amber: { bg: 'rgba(245, 165, 36, 0.18)', fg: '#FFC466' },
  pink: { bg: 'rgba(236, 72, 153, 0.18)', fg: '#FF8AC1' },
  neutral: { bg: 'rgba(216, 208, 242, 0.1)', fg: 'rgba(216, 208, 242, 0.8)' }
}

/** Small tinted tag — meta like "8 min", "Week 2", "Pro". */
const Pill: FC<Props> = ({ label, icon, tone = 'violet' }) => {
  const colors = tones[tone]
  return (
    <Wrap style={{ backgroundColor: colors.bg }}>
      {icon && <SfIcon name={icon} size={11} tint={colors.fg} />}
      <Label style={{ color: colors.fg }}>{label}</Label>
    </Wrap>
  )
}

export default Pill

const Wrap = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 5px 10px;
  border-radius: 999px;
`

const Label = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
`
