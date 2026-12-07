import { test, expect } from '@playwright/test';

const APP_URL = process.env.E2E_APP_URL || 'http://localhost:5173';

test('Unauthenticated user is redirected to /login and sees sign-in form', async ({ page }) => {
  await page.goto(`${APP_URL}/dashboard`);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: /Smart Inbox AI/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Sign In/i })).toBeVisible();
});