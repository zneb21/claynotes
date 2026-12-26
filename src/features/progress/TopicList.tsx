import { GOAL_DAYS, topicKey, type TopicProgress } from '../../core/grade/progress'

export const Days = ({ n }: { n: number }) => (
  <span className="days" role="img" aria-label={`Recalled on ${n} of ${GOAL_DAYS} days`}>
    {Array.from({ length: GOAL_DAYS }, (_, i) => (
      <i key={i} className={i < n ? 'on' : ''} />
    ))}
  </span>
)

export const TopicList = ({ topics }: { topics: TopicProgress[] }) => (
  <ul className="topics">
    {topics.map((t) => (
      <li key={topicKey(t.documentId, t.topic)}>
        <a href={`#/file/${t.documentId}`}>
          <span>
            <b>{t.topic}</b>
            {t.recentCorrect} of your last {t.recentTotal} right
            <span className={`meter ${t.state}`} aria-hidden="true">
              <i style={{ width: `${Math.max(4, t.mastery * 100)}%` }} />
            </span>
          </span>
          <Days n={t.days} />
        </a>
      </li>
    ))}
  </ul>
)
