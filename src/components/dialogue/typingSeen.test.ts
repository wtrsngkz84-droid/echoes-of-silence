import { describe, expect, it } from 'vitest';
import { hasSeenTyping, markTypingSeen } from './typingSeen';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('打字演出已见标记', () => {
  it('首次未标记，标记后按节点返回 true', () => {
    const storage = memoryStorage();
    expect(hasSeenTyping('C1-063', storage)).toBe(false);
    markTypingSeen('C1-063', storage);
    expect(hasSeenTyping('C1-063', storage)).toBe(true);
    expect(storage.map.get('eos.typing.seen.C1-063')).toBe('1');
  });

  it('不同节点互不影响', () => {
    const storage = memoryStorage();
    markTypingSeen('C1-063', storage);
    expect(hasSeenTyping('C1-063', storage)).toBe(true);
    expect(hasSeenTyping('C2-083', storage)).toBe(false);
  });

  it('存储不可用或抛错时静默退化为未见过', () => {
    expect(hasSeenTyping('C1-063', null)).toBe(false);
    expect(() => markTypingSeen('C1-063', null)).not.toThrow();
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(hasSeenTyping('C1-063', throwing)).toBe(false);
    expect(() => markTypingSeen('C1-063', throwing)).not.toThrow();
  });
});
