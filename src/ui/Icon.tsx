export type IconName =
  | 'today' | 'library' | 'quiz' | 'progress' | 'settings' | 'add' | 'back' | 'check'
  | 'more' | 'trash' | 'close' | 'search' | 'file' | 'cards' | 'clock' | 'sound' | 'flag' | 'edit' | 'pause' | 'play' | 'scribble'

export const Icon = ({ name }: { name: IconName }) => (
  <svg width="26" height="26" aria-hidden="true">
    <use href={`#icon-${name}`} />
  </svg>
)
