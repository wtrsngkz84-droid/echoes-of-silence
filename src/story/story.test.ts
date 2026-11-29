import { describe, expect, it } from 'vitest';
import { STORY_INDEX, storyIssues } from './index';
import { buildChapterSummary } from './ch1Summary';
import { buildChapter2Summary } from './ch2Summary';
import { visibleChatMessages, visibleNodeText } from '../engine/engine';
import type { RunState } from '../engine/types';
import { CLUES } from './clues';
import { ENDINGS } from './endings';
import { CHARACTERS } from './characters';
import { hasBlockingIssues } from '../engine/validation';

function allText(): string {
  const parts: string[] = [];
  for (const node of STORY_INDEX.nodes.values()) {
    if (node.text) parts.push(node.text);
    for (const variant of node.variants ?? []) parts.push(variant.text);
    for (const msg of node.messages ?? []) parts.push(msg.text);
    for (const line of node.call?.lines ?? []) parts.push(line.text);
    if (node.crop) {
      parts.push(node.crop.defaultCaption);
      for (const row of node.crop.messages) parts.push(row.text);
    }
    if (node.reasoning) {
      parts.push(node.reasoning.prompt, ...node.reasoning.clues);
      for (const candidate of node.reasoning.candidates) parts.push(candidate.text);
    }
    if (node.checklist) {
      parts.push(node.checklist.prompt);
      for (const item of node.checklist.items) parts.push(item.label);
    }
    if (node.typing) parts.push(node.typing.draft, node.typing.final);
  }
  return parts.join('\n');
}

describe('剧情数据完整性', () => {
  it('正式剧本通过校验，无阻断问题', () => {
    const issues = storyIssues();
    if (issues.length > 0) console.warn('剧情数据校验输出：', issues);
    expect(hasBlockingIssues(issues)).toBe(false);
  });

  it('章节起始节点已注册', () => {
    expect(STORY_INDEX.chapterStarts.ch1).toBe('C1-001');
    expect(STORY_INDEX.nodes.get('C1-001')).toBeDefined();
  });

  it('剧情节点引用的角色已定义', () => {
    for (const node of STORY_INDEX.nodes.values()) {
      if (node.speaker) expect(CHARACTERS[node.speaker], node.id).toBeDefined();
      for (const msg of node.messages ?? []) {
        if (msg.sender) expect(CHARACTERS[msg.sender], `${node.id}/${msg.id}`).toBeDefined();
      }
    }
  });

  it('结局五张卡与引擎判定 id 一致（STORY_BIBLE §12）', () => {
    expect(Object.keys(ENDINGS).sort()).toEqual(['E1', 'E2', 'E3', 'E4', 'E5']);
  });

  it('线索 factRef 均引用 STORY_BIBLE 证据编号 EV-xx', () => {
    for (const clue of Object.values(CLUES)) {
      expect(clue.factRef, clue.id).toMatch(/^EV-\d{2}$/);
    }
  });

  it('选项 hint 仅含玩家向文案，不含内部变量或文档编号', () => {
    for (const node of STORY_INDEX.nodes.values()) {
      for (const option of node.options ?? []) {
        if (!option.hint) continue;
        expect(option.hint, `${node.id}/${option.id}`).not.toMatch(
          /v_|§|EV-|STORY_|GAMEPLAY|默认路径/,
        );
      }
    }
  });

  it('C1-005 群消息段启用 autoFlood，裁剪截图带完整上下文与 4 处断口', () => {
    const node = STORY_INDEX.nodes.get('C1-005');
    expect(node?.autoFlood).toBe(true);
    expect(node?.floodFrom).toBe(7);
    expect(node?.floodIntervalMs).toBe(420);

    const shot = node?.messages?.find((msg) => msg.kind === 'screenshot')?.screenshot;
    expect(shot?.rows).toHaveLength(1);
    expect(shot?.rows[0].time).toBe('20:33');
    expect(shot?.fullContext).toHaveLength(9);
    expect(shot?.fullContext?.find((row) => row.time === '20:33')?.cropped).toBeFalsy();
    expect(shot?.fullContext?.filter((row) => row.cropped)).toHaveLength(4);
  });

  it('C1-051 完整记录截图标记 4 条被公开裁掉的消息', () => {
    const node = STORY_INDEX.nodes.get('C1-051');
    const shot = node?.messages?.find((msg) => msg.kind === 'screenshot')?.screenshot;
    expect(shot?.rows).toHaveLength(9);
    expect(shot?.rows.filter((row) => row.cropped)).toHaveLength(4);
    expect(shot?.fullContext).toBeUndefined();
  });

  it('C1-006 后接入 C1-063 打字又删掉节点，并进入妈妈对话', () => {
    const before = STORY_INDEX.nodes.get('C1-006');
    const typing = STORY_INDEX.nodes.get('C1-063');
    expect(before?.goto).toBe('C1-061');
    expect(typing?.kind).toBe('typing');
    expect(typing?.typing?.label).toBe('给妈妈');
    expect(typing?.typing?.draft).toContain('是我没做好');
    expect(typing?.typing?.final).toBe('');
    expect(typing?.goto).toBe('C1-064');
  });

  it('C1-006 时间线：周日夜里做选择，周一清晨才到妈妈回家', () => {
    const choice = STORY_INDEX.nodes.get('C1-064');
    expect(choice?.kind).toBe('inner');
    expect(choice?.speaker).toBeUndefined();
    expect(choice?.text).toContain('周日夜里');

    const cold = STORY_INDEX.nodes.get('C1-065');
    const times = (cold?.messages ?? []).map((msg) => msg.time).filter(Boolean);
    expect(times).toEqual(['23:41', '23:52']);

    const monday = STORY_INDEX.nodes.get('C1-068');
    expect(monday?.text).toContain('清晨');
  });

  it('C1-009 在 12/5–12/6 提供办公室路径；公示页撤回选项不再使用「不选」', () => {
    const hub = STORY_INDEX.nodes.get('C1-009');
    const office = (hub?.options ?? []).filter((option) => option.goto === 'C1-117');
    expect(office).toHaveLength(2);
    expect(office.every((option) => option.text === '去李老师办公室')).toBe(true);

    const notice = STORY_INDEX.nodes.get('C1-111');
    const back = (notice?.options ?? []).find((option) => option.id === 'C1-111-O3');
    expect(back?.text).toBe('先回家，明天再说');
  });

  it('关键原文逐字包含（STORY_BIBLE §5-A/B/C/E/F/G/H/I/J/K）', () => {
    const text = allText();

    expect(text).toContain(
      '这一次『永安老街』组的成果是全班完成度最高的——尤其是文本部分。林小满——（笑）——是不是你偷偷当了主力呀？好家伙，咱班藏了个笔杆子。这样，这个报告我想送去参加这届『城市记忆』评选，申报表周五前交到我这里。',
    );

    expect(text).toContain(
      '李老师，申报表上……可以附一页分工说明吗？我想把每个人的工作都写清楚——予安的组长、汇报和 PPT，晓芸的访谈，陈屿的摄影和排版，还有我做的那部分。我不想漏掉任何人。另外，PPT 和汇报是予安独立完成的，能不能在材料里写明是她的成果？',
    );
    expect(text).toContain('可以，这个建议很好。就这么附。');

    const privateChat = [
      '小满 在吗',
      '今天老师说要把报告送去参加「城市记忆」评比了诶！我们组也太牛了',
      '对了 申报表上「主要完成人」那栏 我准备填我的名字。汇报是我讲的 PPT 也是我做的 下个月学生会换届我要竞选部长 这个校级奖对我真的很重要',
      '你这次先让让我 以后有的是机会好不好？算我欠你一个人情',
      '汇报确实是你讲的 你讲得真的很好 PPT 也做得漂亮',
      '可是报告的思路和大部分内容是我写的 老师推荐送评的也是报告本身',
      '我觉得不该只填一个名字。表上不是有「成员分工」栏吗 我们把每个人的真实分工都写上去 你的组长和汇报排在第一个 谁的贡献都不会被漏掉 这样对大家都公平',
      '行 我知道了',
      '予安 我没有想抢你的意思。你们跑了三趟老街 联系管委会预约 都是你在弄 我都记得',
    ];
    for (const line of privateChat) expect(text).toContain(line);

    expect(text).toContain(
      '汇报是我讲的 PPT 是我做的 练了十六遍。现在她私聊跟我说 报告的思路和大部分内容是她写的。大家评评理 这算什么？',
    );
    expect(text).toContain(
      '还有 她周四放学专门去办公室找了李老师。说了什么 大家自己想。',
    );

    const groupAttack = [
      '？这就是传说中的学婊吗',
      '我早觉得她有问题 转学生嘛 抱着老师大腿',
      '组长辛苦讲汇报 有人在台下递刀子 [吃瓜]',
      '会不会有误会啊 就一段截图……',
      '哟 圣母出来了 帮她洗地的排队挂号哈',
    ];
    for (const line of groupAttack) expect(text).toContain(line);

    expect(text).toContain(
      '这是昨晚的完整记录。予安 你只截了我一句话。我说了「你的组长和汇报排在第一个 谁的贡献都不会被漏掉」 也说了「我没有想抢你的意思」——这些你都截掉了。',
    );
    expect(text).toContain('我没有要抢任何人的东西。分工表上每个人的名字我都要保住，包括你的。');

    expect(text).toContain(
      '投稿：初二 3 班有人抢组员成果还会装可怜，截图为证，大家认清楚。抱着老师大腿的转学生罢了。',
    );
    expect(text).toContain(
      '我跟你说个事，你可别生气。周四放学我看到林小满进李老师办公室了，待了好久。她跟老师说了什么谁知道？反正申报表你们都交了，她名字还在你后头呢——这种人你防着点。',
    );
    expect(text).toContain(
      '听说有的组为一张申报表闹得不愉快。都要评优选先的人了，『团结』两个字怎么写，不用我再教了吧。',
    );
    expect(text).toContain(
      '本组成果归属公示：林小满 100%，其余组员 0%。——『报告的思路和大部分内容是我写的』',
    );
    expect(text).toContain('我不信那张截图。但我不敢在群里说。——对不起。');
  });

  it('C2-004 裁剪数据指向 20:33，发布配文为 §5-E 定稿', () => {
    const node = STORY_INDEX.nodes.get('C2-004');
    expect(node?.crop?.targetIndex).toBe(5);
    expect(node?.crop?.messages[5].time).toBe('20:33');
    expect(node?.crop?.headerNote).toBe('11/27 夜 · 予安的手机');
    expect(node?.crop?.defaultCaption).toContain(
      '练了十六遍。现在她私聊跟我说 报告的思路和大部分内容是她写的。大家评评理 这算什么？',
    );
    expect(node?.crop?.defaultCaption).toContain(
      '还有 她周四放学专门去办公室找了李老师。说了什么 大家自己想。',
    );
    const crop = node!.crop!;
    const missing = crop.messages
      .map((_, index) => index)
      .filter((index) => index !== crop.targetIndex && !crop.wrongFeedback[index]);
    expect(missing).toEqual([]);
    expect(Object.keys(crop.wrongFeedback)).toHaveLength(crop.messages.length - 1);
  });

  it('C2-083 打字删除标签为「给小满」', () => {
    const node = STORY_INDEX.nodes.get('C2-083');
    expect(node?.kind).toBe('typing');
    expect(node?.typing?.label).toBe('给小满');
  });

  it('C3-046 按 v_xm_ask_cy 显示问句或替代表演，不泄露实现注记', () => {
    const node = STORY_INDEX.nodes.get('C3-046');
    expect(node?.text).toBe('那……明天见。');
    expect(node?.variants?.[0].text).toBe('班会那天……你愿意帮我作证吗？');
    expect(JSON.stringify(node)).not.toContain('若第一章');
    for (const option of node?.options ?? []) {
      expect(option.requires).toEqual({ all: ['v_xm_ask_cy=1'] });
    }

    const base: RunState = {
      runId: 't',
      chapter: 'ch3',
      currentNodeId: 'C3-046',
      flags: {},
      chatPlayed: 0,
      clues: [],
      visitedNodes: [],
    };
    expect(visibleNodeText(base, node!)).toBe('那……明天见。');
    expect(visibleNodeText({ ...base, flags: { v_xm_ask_cy: 1 } }, node!)).toBe(
      '班会那天……你愿意帮我作证吗？',
    );
  });

  it('推理串联的 pair 文本逐字存在于线索列表中（防错字）', () => {
    let linkedNodes = 0;
    for (const node of STORY_INDEX.nodes.values()) {
      const link = node.reasoning?.link;
      if (!link) continue;
      linkedNodes += 1;
      const allClues = [
        ...(node.reasoning?.clues ?? []),
        ...(node.reasoning?.conditionalClues ?? []).map((clue) => clue.text),
      ];
      for (const pairText of link.pair) {
        expect(allClues, `${node.id} / ${pairText}`).toContain(pairText);
      }
    }
    expect(linkedNodes).toBeGreaterThan(0);
    expect(STORY_INDEX.nodes.get('C2-066')?.reasoning?.link).toBeDefined();
    expect(STORY_INDEX.nodes.get('C3-054')?.reasoning?.link).toBeDefined();
  });

  it('神态差分按 ASSET_LIST §9 挂到目标节点', () => {
    const expected: Record<string, string> = {
      'C1-005': 'hurt',
      'C1-006': 'hurt',
      'C1-007': 'hurt',
      'C1-008': 'hope',
      'C1-010': 'hope',
      'C2-003': 'strained',
      'C2-004': 'strained',
      'C2-005': 'strained',
      'C2-007': 'crack',
      'C2-008': 'crack',
      'C3-002': 'tense',
      'C3-004': 'tense',
      'C3-006': 'resolve',
      'C3-007': 'resolve',
    };
    for (const [id, mood] of Object.entries(expected)) {
      expect(STORY_INDEX.nodes.get(id)?.portraitMood).toBe(mood);
    }
  });

  it('C3-021 输入框带场景说明，C3-007 副行提示「你的座位」', () => {
    expect(STORY_INDEX.nodes.get('C3-021')?.composer?.sceneNote).toBe(
      '群聊之夜 · 陈屿侧：群里还在刷。你盯着输入框。',
    );
    expect(STORY_INDEX.nodes.get('C3-007')?.beat).toBe('教室 · 你的座位');
  });

  it('C3-007 按 v_did_ident 追加双重追责，按 v_xm_help 分叉散会行', () => {
    const node = STORY_INDEX.nodes.get('C3-007')!;
    const textsFor = (flags: Record<string, number>) => {
      const run: RunState = {
        runId: 't',
        chapter: 'ch3',
        currentNodeId: 'C3-007',
        flags,
        chatPlayed: 0,
        clues: [],
        visitedNodes: [],
      };
      return visibleChatMessages(run, node).map((msg) => msg.text).join('\n');
    };

    expect(textsFor({ v_did_ident: 1, v_xm_help: 0 })).toContain(
      '那条树洞帖的用词，和你的话一模一样',
    );
    expect(textsFor({ v_did_ident: 0, v_xm_help: 2 })).not.toContain(
      '那条树洞帖的用词，和你的话一模一样',
    );
    expect(textsFor({ v_xm_help: 0 })).toContain('空椅子停在阳光里。');
    expect(textsFor({ v_xm_help: 2 })).toContain('椅子停在阳光里，坐着人。');
  });

  it('C2-009 日期为剧本修订后的 12/13 周日晚', () => {
    const node = STORY_INDEX.nodes.get('C2-009');
    expect(node?.chapter).toBe('ch2');
    expect(node?.title).toContain('12/13');
  });

  it('C1-010 摘要按状态渲染，四条路径的关键行完整', () => {
    const defaultLines = buildChapterSummary({
      v_xm_variant: 0,
      v_xm_stay: 0,
      v_did_mom: 1,
      v_xm_ask_cy: 1,
      v_did_teacher: 1,
      v_xm_help: 3,
    }).map((line) => line.text);
    expect(defaultLines).toContain('妈妈知道了全部。');
    expect(defaultLines).toContain('她敲了办公室的门。李老师收下了全部材料。');
    expect(defaultLines).not.toContain(
      '十二天，她把所有东西都收在帆布包里，没有交出去。',
    );

    const silentLines = buildChapterSummary({
      v_xm_variant: 3,
      v_xm_stay: 1,
      v_xm_help: 0,
    }).map((line) => line.text);
    expect(silentLines.some((line) => line.includes('她留在群里，一句话也没有说'))).toBe(true);
    expect(silentLines).toContain(
      '十二天，她把所有东西都收在帆布包里，没有交出去。',
    );

    const regretLines = buildChapterSummary({
      v_xm_variant: 0,
      v_xm_stay: 0,
      v_xm_help: 2,
      v_did_teacher: 1,
    }).map((line) => line.text);
    expect(regretLines).toContain('她敲了办公室的门。李老师收下了全部材料。');
  });

  it('C2-009 摘要按 duty 渲染，四条路径关键行完整', () => {
    const duty2 = buildChapter2Summary({
      v_zy_duty: 2,
      v_zy_meme_stance: 0,
      v_zy_ask_note: 1,
      v_zy_ask_post: 1,
    }).map((line) => line.text);
    expect(duty2).toContain('名单上的名字，一个一个划掉。最后一个是她自己。');
    expect(duty2).toContain('她问过。答案她没有接住。');

    const duty1 = buildChapter2Summary({ v_zy_duty: 1 }).map((line) => line.text);
    expect(duty1).toContain('那句「对不起」，还躺在输入框里。');

    const dutyNeg = buildChapter2Summary({ v_zy_duty: -1 }).map((line) => line.text);
    expect(dutyNeg).toContain('群里刷过一片『予安yyds』。');
  });
});
