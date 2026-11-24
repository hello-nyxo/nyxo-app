import { Link } from 'expo-router';
import { Pressable } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { game } from '@/coaching/game';
import { useProgress } from '@/coaching/progress';
import { useHealth } from '@/health/use-health';
import { useProfile } from '@/profile';

import { Avatar } from './avatar';
import { color } from './theme';

const SIZE = 36;
const STROKE = 2.5;

/** Header: your avatar, ringed by progress to the next level. Opens your profile. */
export function ProfileButton() {
  const profile = useProfile();
  const { nights } = useHealth();
  const g = game(nights, useProgress());
  const r = (SIZE - STROKE) / 2;
  const length = 2 * Math.PI * r;
  const share = (g.points - g.from) / Math.max(1, g.to - g.from);
  return (
    <Link href="/profile" asChild>
      <Pressable hitSlop={8} accessibilityLabel="Profile" className="active:opacity-70" style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={color.raised} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            stroke={color.brandLight}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${length * share} ${length}`}
            strokeLinecap="round"
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <Avatar profile={profile} size={SIZE - STROKE * 2 - 3} />
      </Pressable>
    </Link>
  );
}
