import type { CSSProperties } from 'react'

/** The name in clay, one letter at a time. */
export const Name = ({ as: Tag }: { as: 'h1' | 'p' }) => (
  <Tag className="clay-name" aria-label={Tag === 'h1' ? 'Claynotes' : undefined} aria-hidden={Tag === 'p' || undefined}>
    {[...'Claynotes'].map((letter, i) => (
      <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
        {letter}
      </span>
    ))}
  </Tag>
)
