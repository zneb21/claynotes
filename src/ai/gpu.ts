let last: Promise<unknown> = Promise.resolve()

/** Runs one model at a time. Two at once would not fit in an iPad's memory. */
export function onGpu<T>(work: () => Promise<T>): Promise<T> {
  const next = last.then(work, work)
  last = next.catch(() => undefined)
  return next
}
