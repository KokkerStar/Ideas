import { useId } from 'react';
import { type Idea } from '../domain';

export function IdeaCard({ idea }: { idea: Idea }) {
  const titleId = useId();

  return (
    <article className={`card card--${idea.color}`} aria-labelledby={titleId}>
      <h2 id={titleId} className="card__title">
        {idea.title}
      </h2>

      {idea.description !== '' ? <p className="card__description">{idea.description}</p> : null}

      {idea.tags.length > 0 ? (
        <ul className="card__tags">
          {idea.tags.map((tag) => (
            <li key={tag} className="card__tag">
              #{tag}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
