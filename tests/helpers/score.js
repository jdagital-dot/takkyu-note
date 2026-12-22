// 詳細スコア入力の操作ヘルパー: 取られた側の点数 → 取った人の名前、の2タップで1セット
export async function enterSet(page, loserPoint, winner) {
  if (loserPoint >= 14) await page.click('.sb-pt-btn.more');
  await page.click(`.sb-pt-btn[data-point="${loserPoint}"]`);
  await page.click(`.sb-win-btn[data-winner="${winner}"]`);
}
