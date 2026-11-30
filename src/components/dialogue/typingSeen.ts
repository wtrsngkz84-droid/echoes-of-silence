/** 「打字又删掉」节点已见标记（localStorage，不写入存档 schema）。 */

const SEEN_PREFIX = 'eos.typing.seen.';

export interface TypingSeenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): TypingSeenStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function hasSeenTyping(
  nodeId: string,
  storage: TypingSeenStorage | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(`${SEEN_PREFIX}${nodeId}`) === '1';
  } catch {
    return false;
  }
}

export function markTypingSeen(
  nodeId: string,
  storage: TypingSeenStorage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(`${SEEN_PREFIX}${nodeId}`, '1');
  } catch {
    // 存储不可用时静默忽略：本次会话内退化为不可跳过
  }
}
