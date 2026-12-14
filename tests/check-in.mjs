// Use the same pre-game controls as a new player. Refreshes within this tab
// resume the session without restarting the checks.
export async function checkIn(page) {
  await page.locator('[data-mode="desktop"]').click()
  const next = page.locator('#preflight .forward')
  await page.locator('[data-phase="keys"]').waitFor()
  for (const key of ['w', 'a', 's', 'd', 'e', 'q', 'f', 'h', 'Shift', 'Space', 'Tab', 'Escape'])
    await page.keyboard.press(key)
  await next.click()
  const { width, height } = page.viewportSize()
  for (const [x, y] of [
    [0.5, 0.24],
    [0.5, 0.76],
    [0.24, 0.5],
    [0.76, 0.5],
  ])
    await page.mouse.move(width * x, height * y)
  await next.click()
  await page.getByRole('button', { name: '保持窗口模式' }).click()
  await page.getByRole('button', { name: '进入主页' }).click()
}
