import { describe, expect, it } from 'vitest';
import { endingEcho } from './endingEcho';

const line = (flags: Record<string, number | string | boolean>) => endingEcho(flags).line;

describe('结局页「你的回声」映射', () => {
  it('十个判定值分别映射到对应文案', () => {
    expect(line({ v_cy_act: 3 })).toBe('你把删掉的那句话发了出去。这次，群里的人都看见了。');
    expect(line({ v_cy_act: 2 })).toBe(
      '你去了办公室。那些照片和时间线，终于不只是躺在你的相册里。',
    );
    expect(line({ v_cy_act: 1 })).toBe('你把照片和时间线发给了她。没有第三个人知道。');
    expect(line({ v_zy_duty: 2 })).toBe('六项清单，你一项一项做完了——最后一个是她自己。');
    expect(line({ v_zy_duty: 1 })).toBe('清单你只做了一半。另一半，你留给了明天。');
    expect(line({ v_xm_help: 3 })).toBe('你陪她走到了老师面前。那一次，她不是一个人。');
    expect(line({ v_xm_help: 2 })).toBe('你把话递到了老师那里，剩下的交给了大人。');
    expect(line({ v_did_told: 1 })).toBe('公示那天你告诉了她：名字在第二个。她只是点了点头。');
    expect(line({ v_xm_stay: 1 })).toBe('群你一直留着。你始终在线，始终没说话。');
    expect(line({ v_cy_act: 0 })).toBe('最后一次机会摆在面前，你没有伸手。');
  });

  it('多变量同时存在时按既定优先级取第一条', () => {
    expect(
      line({ v_cy_act: 3, v_zy_duty: 2, v_xm_help: 3, v_did_told: 1, v_xm_stay: 1 }),
    ).toBe('你把删掉的那句话发了出去。这次，群里的人都看见了。');
    expect(line({ v_cy_act: 1, v_zy_duty: 2, v_xm_help: 3 })).toBe(
      '你把照片和时间线发给了她。没有第三个人知道。',
    );
    expect(line({ v_zy_duty: 1, v_xm_help: 3, v_did_told: 1 })).toBe(
      '清单你只做了一半。另一半，你留给了明天。',
    );
    expect(line({ v_xm_help: 2, v_did_told: 1, v_xm_stay: 1 })).toBe(
      '你把话递到了老师那里，剩下的交给了大人。',
    );
    expect(line({ v_cy_act: 0, v_xm_help: 3 })).toBe(
      '你陪她走到了老师面前。那一次，她不是一个人。',
    );
  });

  it('v_cy_act=0 只在显式写入时命中；全空走兜底', () => {
    expect(line({ v_cy_act: 0 })).toBe('最后一次机会摆在面前，你没有伸手。');
    expect(line({})).toBe('这一周，你说了些什么，也沉默过什么。');
  });

  it('未参与结尾判定的变量不影响映射结果', () => {
    expect(line({ v_xm_variant: 3, v_mom_alert: 1, v_xm_openness: 0 })).toBe(
      '这一周，你说了些什么，也沉默过什么。',
    );
  });
});
