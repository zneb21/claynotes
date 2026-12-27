import { writeWithRules } from './rules'
import type { SourcePart } from './types'

self.onmessage = ({ data }: MessageEvent<SourcePart[]>) => self.postMessage(writeWithRules(data))
