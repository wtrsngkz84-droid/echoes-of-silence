/** 推理指认纯状态机（GAMEPLAY_DESIGN §4.3）：错误不惩罚、可重试。 */

import type { ReasoningContent } from '../../engine/types';

export interface ReasoningState {
  wrongPicks: number;
  feedback: string | null;
  solved: boolean;
  /** 已选线索文本（最多 2 条，按点击顺序） */
  picked: string[];
  /** 两条线索是否已串对 */
  linked: boolean;
}

type ReasoningLink = NonNullable<ReasoningContent['link']>;

export function createReasoningState(): ReasoningState {
  return { wrongPicks: 0, feedback: null, solved: false, picked: [], linked: false };
}

function resolveLink(state: ReasoningState, link: ReasoningLink): ReasoningState {
  if (state.picked.length < 2) return state;
  const [a, b] = state.picked;
  const [x, y] = link.pair;
  const matched = (a === x && b === y) || (a === y && b === x);
  if (matched) return { ...state, linked: true, feedback: null };
  return { ...state, picked: [], feedback: link.wrongFeedback };
}

export function toggleReasoningClue(
  state: ReasoningState,
  clueText: string,
  link: ReasoningLink,
): ReasoningState {
  if (state.solved || state.linked) return state;
  if (state.picked.includes(clueText)) {
    return { ...state, picked: state.picked.filter((text) => text !== clueText) };
  }
  if (state.picked.length < 2) {
    return resolveLink({ ...state, picked: [...state.picked, clueText], feedback: null }, link);
  }
  return resolveLink({ ...state, picked: [state.picked[1], clueText], feedback: null }, link);
}

export function pickReasoningCandidate(
  state: ReasoningState,
  correct: boolean,
  wrongFeedback: string,
  link?: ReasoningContent['link'],
): ReasoningState {
  if (state.solved) return state;
  if (link && !state.linked) return state;
  if (correct) return { ...state, feedback: null, solved: true };
  return {
    ...state,
    wrongPicks: state.wrongPicks + 1,
    feedback: wrongFeedback,
  };
}
