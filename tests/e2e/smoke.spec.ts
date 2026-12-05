import { expect, test } from '@playwright/test';

const username = process.env.E2E_USERNAME || '';
const password = process.env.E2E_PASSWORD || '';

test('login page loads', async ({ page }) => {
  const severe: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /ReferenceError|TypeError|SyntaxError/.test(msg.text())) {
      severe.push(msg.text());
    }
  });

  const response = await page.goto('/login');
  expect(response?.status()).toBe(200);
  await expect(page.locator('#login_email')).toBeVisible();
  await expect(page.locator('#login_password')).toBeVisible();
  expect(severe).toEqual([]);
});

test('authenticated desk and PU Curing Rack page', async ({ page }) => {
  test.skip(!username || !password, 'E2E_USERNAME/E2E_PASSWORD not configured');

  await page.goto('/login');
  await page.fill('#login_email', username);
  await page.fill('#login_password', password);
  await page.click('button[type="submit"], .login-btn');
  await page.waitForURL(/\/(desk|app)/, { timeout: 30_000 });

  const response = await page.goto('/desk/pu-curing-rack');
  expect(response?.status()).toBe(200);
  await expect(page.getByText('PU Curing Rack').first()).toBeVisible();
});
