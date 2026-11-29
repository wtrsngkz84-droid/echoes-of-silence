import type { FlagValue, Flags } from '../engine/types';

/** 结局页「你的回声」固定重玩钩子 */
export const ENDING_ECHO_HOOK = '同一周，换一种沉默，回声会不同。';

const FALLBACK_LINE = '这一周，你说了些什么，也沉默过什么。';

/** 顺序即优先级：取第一条命中 */
const ECHO_RULES: ReadonlyArray<readonly [string, number, string]> = [
  ['v_cy_act', 3, '你把删掉的那句话发了出去。这次，群里的人都看见了。'],
  ['v_cy_act', 2, '你去了办公室。那些照片和时间线，终于不只是躺在你的相册里。'],
  ['v_cy_act', 1, '你把照片和时间线发给了她。没有第三个人知道。'],
  ['v_zy_duty', 2, '六项清单，你一项一项做完了——最后一个是她自己。'],
  ['v_zy_duty', 1, '清单你只做了一半。另一半，你留给了明天。'],
  ['v_xm_help', 3, '你陪她走到了老师面前。那一次，她不是一个人。'],
  ['v_xm_help', 2, '你把话递到了老师那里，剩下的交给了大人。'],
  ['v_did_told', 1, '公示那天你告诉了她：名字在第二个。她只是点了点头。'],
  ['v_xm_stay', 1, '群你一直留着。你始终在线，始终没说话。'],
  ['v_cy_act', 0, '最后一次机会摆在面前，你没有伸手。'],
];

/** 变量缺失返回 undefined（区别于显式 0），兜底行据此生效 */
function flagNumber(flags: Flags, key: string): number | undefined {
  const raw: FlagValue | undefined = flags[key];
  if (typeof raw === 'number') return raw;
  if (raw === true) return 1;
  if (typeof raw === 'string' && raw.trim() !== '' && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }
  return undefined;
}

/** 结局页「你的回声」：按本局 flags 取第一条命中的定向短句 */
export function endingEcho(flags: Flags): { line: string } {
  for (const [key, expected, line] of ECHO_RULES) {
    if (flagNumber(flags, key) === expected) return { line };
  }
  return { line: FALLBACK_LINE };
}
