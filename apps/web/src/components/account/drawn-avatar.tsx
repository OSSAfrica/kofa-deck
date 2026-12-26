import { BauhausAvatar } from '@winkfold/avatars/bauhaus'

/** The Kofa mark's colours: terracotta, warm panel, ink and brown. */
const COLORS = ['#a45139', '#d5a17f', '#282925', '#945b40']

/** Drawn in the browser, so the account's ID never leaves Kofa. */
export default function DrawnAvatar({ seed, size }: { seed: string; size: number }) {
  return (
    <BauhausAvatar
      name={seed}
      size={size}
      shape="circle"
      colors={COLORS}
      motion="hover"
      title={false}
    />
  )
}
