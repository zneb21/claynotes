export type IconName = 'today' | 'library' | 'quiz' | 'progress' | 'settings' | 'add' | 'back' | 'check'

export const Icon = ({ name }: { name: IconName }) => (
  <svg width="26" height="26" aria-hidden="true">
    <use href={`#icon-${name}`} />
  </svg>
)
