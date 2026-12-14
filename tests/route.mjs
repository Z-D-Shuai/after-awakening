// Normal inputs only. A fixed 90-degree mouse delta avoids timing drift on long straight walks.
export function route(page, shot = async () => {}) {
  const k = page.keyboard
  const wait = (n) => page.waitForTimeout(n)
  const prompt = (label) => page.locator('#prompt').filter({ hasText: label }).waitFor({ timeout: 3000 })
  async function look(dx, dy = 0) {
    await page.evaluate(
      ([movementX, movementY]) =>
        document.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY })),
      [dx, dy],
    )
    await wait(135)
  }
  async function walk(ms) {
    await k.down('w')
    await wait(ms)
    await k.up('w')
    await wait(160)
  }
  async function search() {
    await k.press('q')
    await wait(550)
    await shot('01-gate')
    await walk(3250)
    await look(698, 132)
    await prompt('翻看夜班交接')
    await shot('01-key')
    await k.press('e')
    await page.locator('.record').waitFor({ timeout: 1800 })
    await shot('01-note')
    await k.press('e')
    await look(698, -132)
    await walk(3200)
    await look(698, 86)
    await prompt('插入钥匙')
    await shot('01-lock')
    await k.press('e')
    await look(-698, -86)
    await prompt('拉开 A 门')
    await k.press('e')
  }
  async function relay() {
    await k.down('w')
    await page.locator('#prompt').filter({ hasText: '检查配电盘' }).waitFor({ timeout: 15800 })
    await wait(560)
    await k.up('w')
    await wait(165)
    await look(-698, 60)
    await prompt('检查配电盘')
    await shot('05-switch')
    await k.press('e')
    await page.locator('#circuit').waitFor({ timeout: 1800 })
    await shot('05-circuit')
    for (const key of ['e', 'e', 'w', 'e', 'd', 'e', 's', 'e', 's', 'e', 'd', 'e', 'w', 'e', 'e']) {
      await k.press(key)
      await wait(76)
    }
    await wait(160)
    await shot('05-solved')
    await page.locator('#circuit').waitFor({ state: 'hidden', timeout: 2100 })
    await look(698, -60)
  }
  return { search, relay, look, walk }
}
