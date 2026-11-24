import { FC } from 'react'
import { Image } from 'expo-image'

type Props = {
  name: string
  size?: number
  tint?: string
}

/** SF Symbol rendered via expo-image's `sf:` source (iOS renders natively). */
const SfIcon: FC<Props> = ({ name, size = 20, tint }) => (
  <Image
    source={`sf:${name}`}
    style={{ width: size, height: size }}
    tintColor={tint}
    contentFit="contain"
  />
)

export default SfIcon
