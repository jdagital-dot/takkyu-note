import { test, expect } from '@playwright/test';
import { enterSet } from './helpers/score.js';

// 体験モードで試すので、テスト用アカウントは不要
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.click('button:has-text("登録せずに試してみる")');
  await page.waitForSelector('#screen-home.active');
  await page.click('#nav-record');
});

const rows = page => page.locator('#score-board .sb-row');
const save = page => page.click('button.submit-btn');

async function closeConfirm(page) {
  const no = page.locator('#confirm-modal.show button:has-text("追加しない")');
  await no.click();
}

test('2タップで1セット入り、デュースの点数も自動で決まる', async ({ page }) => {
  await page.fill('#opponent-name', '佐藤 次郎');
  await expect(page.locator('.sb-win-btn[data-winner="my"]')).toBeDisabled();
  await expect(page.locator('.sb-win-btn[data-winner="opp"]')).toContainText('佐藤 次郎');

  await enterSet(page, 8, 'my');
  await enterSet(page, 0, 'opp');
  await enterSet(page, 12, 'my');
  await enterSet(page, 16, 'my');
  await expect(rows(page)).toHaveText([/11\s*第1セット\s*8/, /0\s*第2セット\s*11/, /14\s*第3セット\s*12/, /18\s*第4セット\s*16/]);
  await expect(page.locator('.sb-result')).toHaveText('勝ち（3 − 1）');
  await expect(page.locator('.sb-pts')).toHaveCount(0);

  await save(page);
  await page.waitForSelector('#screen-home.active');
  await closeConfirm(page);
  const card = page.locator('.match-card', { hasText: '佐藤 次郎' });
  await expect(card.locator('.set-line')).toHaveText(['11-8', '0-11', '14-12', '18-16']);
});

test('1つ戻る・セットごとの修正・結果を消す', async ({ page }) => {
  await enterSet(page, 5, 'my');
  await enterSet(page, 7, 'my');

  // 1つ戻ると名前を押す前に戻る
  await page.click('.sb-act:has-text("1つ戻る")');
  await expect(rows(page)).toHaveCount(1);
  await expect(page.locator('.sb-pt-btn.selected')).toHaveText('7');
  await page.click('.sb-win-btn[data-winner="opp"]');
  await expect(page.locator('.sb-total')).toHaveText('1 − 1');

  // 1セット目だけ直す
  await rows(page).nth(0).click();
  await enterSet(page, 3, 'opp');
  await expect(rows(page)).toHaveText([/3\s*第1セット\s*11/, /7\s*第2セット\s*11/]);

  // このセットを消す
  await rows(page).nth(0).click();
  await page.click('.sb-act:has-text("このセットを消す")');
  await expect(rows(page)).toHaveCount(1);

  // 結果を消すのは2回押したときだけ
  await page.click('.sb-act:has-text("結果を消す")');
  await expect(rows(page)).toHaveCount(1);
  await page.click('.sb-act:has-text("もう一度押すと消えます")');
  await expect(rows(page)).toHaveCount(0);
});

test('3セット先取のあとも7セットマッチとして続けられる', async ({ page }) => {
  for (const w of ['my', 'my', 'my']) await enterSet(page, 9, w);
  await page.click('.sb-act:has-text("続ける")');
  for (const w of ['opp', 'opp', 'opp', 'my']) await enterSet(page, 9, w);
  await expect(page.locator('.sb-result')).toHaveText('勝ち（4 − 3）');
  await expect(page.locator('.sb-act:has-text("続ける")')).toHaveCount(0);
});

test('勝敗が決まらないスコアでは保存しない', async ({ page }) => {
  await save(page);
  await expect(page.locator('#toast')).toContainText('スコアを入れてください');
  await expect(page.locator('#screen-record')).toHaveClass(/active/);

  await enterSet(page, 9, 'my');
  await page.click('.sb-pt-btn[data-point="4"]');
  await save(page);
  await expect(page.locator('#toast')).toContainText('名前を押してください');

  await page.click('.sb-win-btn[data-winner="opp"]');
  await save(page);
  await expect(page.locator('#toast')).toContainText('勝敗が決まりません');
  await expect(page.locator('#screen-record')).toHaveClass(/active/);
});

test('スコアなしで残っている勝ち試合は、メモだけ直しても勝ちのまま', async ({ page }) => {
  const id = await page.evaluate(async () => {
    const m = await window.matchesService.create({ opponent: '昔の相手', team: '', matchType: '練習試合', score: '—', gamesWon: null, gamesLost: null, win: true, tags: [], memo: '' });
    window.renderMatches();
    window.startEditMatch(m.id);
    return m.id;
  });
  await page.fill('#match-memo', 'メモを追加');
  await save(page);
  await page.waitForSelector('#screen-home.active');
  const m = await page.evaluate(i => window.matchesService.getCurrent().find(x => x.id === i), id);
  expect(m.win).toBe(true);
  expect(m.memo).toBe('メモを追加');
});

test('記録済みの試合を開くと元のスコアが入り、直して更新できる', async ({ page }) => {
  await page.click('#nav-home');
  await page.click('.match-card:has-text("伊藤 颯")');
  await page.click('button:has-text("編集する")');
  await expect(rows(page)).toHaveCount(5);
  await rows(page).nth(4).click();
  await page.click('.sb-win-btn[data-winner="my"]');
  await expect(page.locator('.sb-result')).toHaveText('勝ち（3 − 2）');
  await save(page);
  await page.waitForSelector('#screen-home.active');
  await expect(page.locator('.match-card:has-text("伊藤 颯") .set-line').last()).toHaveText('11-9');
});
