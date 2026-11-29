import { describe, expect, it } from 'vitest';
import type { ReasoningContent } from '../../engine/types';
import {
  createReasoningState,
  pickReasoningCandidate,
  toggleReasoningClue,
} from './reasoningState';

const LINK: NonNullable<ReasoningContent['link']> = {
  pair: ['线索甲', '线索乙'],
  prompt: '先选出两条能互相作证的线索。',
  successLine: '两条并在一起，只剩一个名字。',
  wrongFeedback: '这两条并不到一起。再看看别的。',
};

describe('推理指认状态机', () => {
  it('错误候选保留线索并给出反馈，可重试', () => {
    let state = createReasoningState();
    state = pickReasoningCandidate(state, false, '你怀疑错了。线索还在。');
    expect(state.solved).toBe(false);
    expect(state.wrongPicks).toBe(1);
    expect(state.feedback).toBe('你怀疑错了。线索还在。');

    state = pickReasoningCandidate(state, false, '你怀疑错了。线索还在。');
    expect(state.wrongPicks).toBe(2);
  });

  it('正确候选标记 solved，之后不再改变', () => {
    const wrong = pickReasoningCandidate(createReasoningState(), false, '错');
    const solved = pickReasoningCandidate(wrong, true, '错');
    expect(solved.solved).toBe(true);
    expect(solved.feedback).toBeNull();
    expect(pickReasoningCandidate(solved, false, '错')).toBe(solved);
  });
});

describe('线索串联状态机', () => {
  const link = LINK;
  const toggle = (state: ReturnType<typeof createReasoningState>, clue: string) =>
    toggleReasoningClue(state, clue, link);

  it('两种点击顺序都能串对，并保留两条选中', () => {
    const ab = toggle(toggle(createReasoningState(), '线索甲'), '线索乙');
    expect(ab.linked).toBe(true);
    expect(ab.picked).toEqual(['线索甲', '线索乙']);
    expect(ab.feedback).toBeNull();

    const ba = toggle(toggle(createReasoningState(), '线索乙'), '线索甲');
    expect(ba.linked).toBe(true);
    expect(ba.picked).toEqual(['线索乙', '线索甲']);
  });

  it('选错组合：提示并清空选中，不计入 wrongPicks', () => {
    let state = toggle(createReasoningState(), '线索甲');
    state = toggle(state, '线索丙');
    expect(state.linked).toBe(false);
    expect(state.picked).toEqual([]);
    expect(state.feedback).toBe(link.wrongFeedback);
    expect(state.wrongPicks).toBe(0);

    state = toggle(state, '线索乙');
    expect(state.feedback).toBeNull();
    expect(state.picked).toEqual(['线索乙']);
  });

  it('点已选中的线索取消选中', () => {
    let state = toggle(createReasoningState(), '线索甲');
    state = toggle(state, '线索甲');
    expect(state.picked).toEqual([]);
    expect(state.linked).toBe(false);
  });

  it('已满两条时点击新线索替换最早选中的一条', () => {
    const full = { ...createReasoningState(), picked: ['线索丙', '线索甲'] };
    const next = toggle(full, '线索乙');
    expect(next.picked).toEqual(['线索甲', '线索乙']);
    expect(next.linked).toBe(true);

    const fullWrong = { ...createReasoningState(), picked: ['线索甲', '线索丙'] };
    const replaced = toggle(fullWrong, '线索丁');
    expect(replaced.picked).toEqual([]);
    expect(replaced.feedback).toBe(link.wrongFeedback);
  });

  it('串联前候选无效，串联后可指认', () => {
    const initial = createReasoningState();
    expect(pickReasoningCandidate(initial, true, '你怀疑错了。线索还在。', link)).toBe(initial);

    const linked = toggle(toggle(createReasoningState(), '线索甲'), '线索乙');
    const wrong = pickReasoningCandidate(linked, false, '你怀疑错了。线索还在。', link);
    expect(wrong.wrongPicks).toBe(1);
    expect(wrong.feedback).toBe('你怀疑错了。线索还在。');

    const solved = pickReasoningCandidate(linked, true, '你怀疑错了。线索还在。', link);
    expect(solved.solved).toBe(true);
    expect(solved.feedback).toBeNull();
  });

  it('solved 后冻结：不再接受线索或候选操作', () => {
    const solved = {
      ...createReasoningState(),
      linked: true,
      picked: ['线索甲', '线索乙'],
      solved: true,
    };
    expect(toggle(solved, '线索甲')).toBe(solved);
    expect(pickReasoningCandidate(solved, false, '错', link)).toBe(solved);
    expect(pickReasoningCandidate(solved, true, '错', link)).toBe(solved);
  });

  it('缺少 link 的节点保持旧行为（候选可直接指认）', () => {
    const solved = pickReasoningCandidate(createReasoningState(), true, '错');
    expect(solved.solved).toBe(true);
  });
});
