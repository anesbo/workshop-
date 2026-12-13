import { test, expect } from '@playwright/test';

test.describe('Esperanza Club Workshops — End-to-End Verification', () => {
  test('Full user journey: Hero, EN/AR switch, 3D location zoom, video expansion, registration & admin dashboard', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    // 1. Hero section checks
    await expect(page.locator('#hero')).toBeVisible();
    await expect(page.locator('#hero img[src="/assets/logo-emblem.png"]')).toBeVisible();
    await expect(page.locator('#hero h1')).toContainText('ESPERANZA');

    // Bilingual EN <-> AR toggle
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('#hero h1')).toContainText('إسبيرانزا');

    // Switch back to English
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    // 2. Section 2: 3D World Location zoom -> Area model -> Google Maps marker
    await page.locator('#location').scrollIntoViewIfNeeded();
    await page.getByTestId('location-zoom-btn').click();
    const venueMarker = page.getByTestId('area-venue-marker');
    await expect(venueMarker).toBeVisible({ timeout: 5000 });
    await expect(venueMarker).toContainText('مركز الترفيه العلمي جيجل');
    await expect(venueMarker).toHaveAttribute('href', 'https://maps.app.goo.gl/euDYakcHi669kM6E6');

    // Reverse zoom back to globe
    await page.getByTestId('location-back-globe-btn').click();
    await expect(page.getByTestId('location-zoom-btn')).toBeVisible();

    // 3. Section 3: Two non-controllable looped videos + click-to-expand modal
    await page.locator('#workshops').scrollIntoViewIfNeeded();
    const videos = page.locator('#workshops video');
    await expect(videos).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      const hasControls = await videos.nth(i).evaluate((el: HTMLVideoElement) => el.controls);
      const isLoop = await videos.nth(i).evaluate((el: HTMLVideoElement) => el.loop);
      expect(hasControls).toBe(false);
      expect(isLoop).toBe(true);
    }

    // Expand AI Prompting video card
    await page.getByTestId('video-card-ai-prompting').click();
    const modal = page.getByTestId('video-expanded-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('AI Prompting');

    // Register from modal -> opens Section 4 registration form with AI Prompting preselected
    await page.getByTestId('modal-register-btn').click();
    await expect(page.getByTestId('registration-form-panel')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('workshop-option-ai-prompting')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByTestId('workshop-option-video-editing')).toHaveAttribute(
      'aria-checked',
      'false',
    );

    // 4. Fill registration form + check Lunch (+200 DA) + Submit
    await page.fill('#firstName', 'Karim');
    await page.fill('#lastName', 'Mansouri');
    await page.fill('#specialty', 'Software Engineering');
    await page.fill('#email', 'karim.mansouri@univ-jijel.dz');

    // Verify arrival total updates from 0 DA to 200 DA when lunch is checked
    await expect(page.getByTestId('arrival-total')).toContainText('0 DA');
    await page.getByTestId('lunch-checkbox').check();
    await expect(page.getByTestId('arrival-total')).toContainText('200 DA');

    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('registration-success')).toBeVisible({ timeout: 5000 });
    const regCode = (await page.getByTestId('confirmed-code').textContent())?.trim() ?? '';
    expect(regCode).toMatch(/^ESP-[0-9A-F]{8}$/);

    // 5. Navigate to Admin Dashboard -> Login -> Verify new registration, filters & exports
    await page.getByTestId('admin-nav-link').click();
    await expect(page.getByTestId('admin-login-form')).toBeVisible();
    await page.fill('#adminPassword', 'esperanza-admin-2026');
    await page.getByTestId('admin-login-submit').click();

    await expect(page.getByTestId(`reg-row-${regCode}`)).toBeVisible({ timeout: 5000 });

    // Filter by Workshop (AI Prompting) + Day (Day 2) + Lunch (Yes)
    await page.getByTestId('filter-workshop').selectOption('ai-prompting');
    await page.getByTestId('filter-day').selectOption('day-2');
    await page.getByTestId('filter-lunch').selectOption('yes');
    await expect(page.getByTestId(`reg-row-${regCode}`)).toBeVisible();

    // Test CSV & Excel downloads
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-csv-btn').click(),
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/);

    const [xlsxDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-excel-btn').click(),
    ]);
    expect(xlsxDownload.suggestedFilename()).toMatch(/\.xlsx$/);

    expect(errors).toEqual([]);
  });

  test('Mobile responsiveness check (390x844, zero horizontal overflow)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('#hero')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    await page.locator('#register').scrollIntoViewIfNeeded();
    await page.getByTestId('ready-start-btn').click();
    await expect(page.getByTestId('registration-form-panel')).toBeVisible({ timeout: 5000 });
  });
});
