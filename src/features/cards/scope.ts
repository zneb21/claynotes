/** Which cards an address means: `subject:<id>`, `file:<id>`, or everything. */
export const scopeOf = (id: string) => {
  const at = id.indexOf(':')
  const [kind, value] = [id.slice(0, at), id.slice(at + 1)]
  return kind === 'file' ? { documentId: value } : kind === 'subject' ? { categoryId: value } : {}
}

/** The page a file's or subject's cards were opened from. */
export const homeOf = (id: string) => (id.startsWith('file:') ? `#/file/${id.slice(5)}` : id.startsWith('subject:') && id.length > 8 ? `#/library/${id.slice(8)}` : '#/cards')
