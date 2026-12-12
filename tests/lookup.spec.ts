import { test, expect } from '@playwright/test'
test('search a shipment and inspect receipt, exception and missing number', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByText('POD-1042-9C')).toBeVisible()
  await page.getByRole('button', { name: 'TIDE-208' }).click()
  await expect(page.getByRole('alert')).toContainText('b3')
  await expect(page.locator('h2')).toHaveText('Exception')
  await page.getByLabel('Carrier').selectOption('ARC')
  await page.getByLabel('Tracking number').fill('arc-1042')
  await page.getByText('Track shipment', { exact: true }).click()
  await expect(page.locator('li')).toHaveCount(4)
  await expect(page.locator('h2')).toHaveText('Delivered')
  await expect(page.getByText('POD-1042-9C')).toBeVisible()
  await page.screenshot({ path: 'test-results/lookup.png', fullPage: true })
  await page.setViewportSize({ width: 375, height: 812 })
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375)
  await page.getByLabel('Tracking number').fill('MISSING-0')
  await page.getByText('Track shipment', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('not found')
})
