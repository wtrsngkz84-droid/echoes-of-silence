import { useState } from 'react';
import type { ReasoningContent } from '../../engine/types';
import {
  createReasoningState,
  pickReasoningCandidate,
  toggleReasoningClue,
} from './reasoningState';

interface ReasoningPanelProps {
  content: ReasoningContent;
  clues: string[];
  onSolved: () => void;
}

/** 推理指认（GAMEPLAY_DESIGN §4.3）：线索陈列 + 四候选；错误不惩罚、可重试。 */
export function ReasoningPanel({ content, clues, onSolved }: ReasoningPanelProps) {
  const [state, setState] = useState(createReasoningState);
  const link = content.link;
  const candidatesLocked = Boolean(link && !state.linked);

  return (
    <div className="reasoning-panel">
      <div className="reasoning-panel__card">
        <div className="reasoning-panel__kicker">推理指认 · 轻推理，不计分</div>
        <h2 className="reasoning-panel__prompt">{content.prompt}</h2>
        {link && <p className="reasoning-panel__link-prompt">{link.prompt}</p>}
        <ul className={`reasoning-panel__clues${link ? ' reasoning-panel__clues--linked' : ''}`}>
          {clues.map((clue) =>
            link ? (
              <li key={clue}>
                <button
                  type="button"
                  className={`reasoning-panel__clue${
                    state.picked.includes(clue) ? ' is-picked' : ''
                  }`}
                  aria-pressed={state.picked.includes(clue)}
                  onClick={(event) => {
                    event.stopPropagation();
                    setState(toggleReasoningClue(state, clue, link));
                  }}
                >
                  {clue}
                </button>
              </li>
            ) : (
              <li key={clue}>{clue}</li>
            ),
          )}
        </ul>
        {link && state.linked && (
          <div className="reasoning-panel__success">{link.successLine}</div>
        )}
        <div className="reasoning-panel__candidates">
          {content.candidates.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              className="reasoning-panel__candidate"
              data-candidate-id={candidate.id}
              disabled={candidatesLocked}
              onClick={(event) => {
                event.stopPropagation();
                const next = pickReasoningCandidate(
                  state,
                  Boolean(candidate.correct),
                  content.wrongFeedback,
                  link,
                );
                setState(next);
                if (next.solved) onSolved();
              }}
            >
              {candidate.text}
            </button>
          ))}
        </div>
        {state.feedback && <div className="reasoning-panel__feedback">{state.feedback}</div>}
      </div>
    </div>
  );
}
