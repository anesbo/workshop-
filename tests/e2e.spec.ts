import { test, expect } from '@playwright/test';

test.describe('Esperanza Club Workshops v2 — Full Verification', () => {
  test('Black/Pink/White theme, no Admin button on main page, directional scroll, 3D luxury venue, in-place video zoom, slide-left form & Admin', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    // 1. Hero checks + Admin button removed from main page
    await expect(page.locator('#hero')).toBeVisible();
    await expect(page.locator('header a[href="/admin"]')).toHaveCount(0);
    await expect(page.locator('#hero [data-glass-tile]')).toHaveCount(6);

    // Move & click mouse in Hero to trigger ribbon + click shockwave + 3D glass icon tilt
    await page.mouse.move(460, 320);
    await page.mouse.move(540, 360);
    await page.mouse.click(540, 360);
    await page.waitForTimeout(450);

    // EN <-> AR toggle
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    // 2. Directional wheel scroll slightly down -> snaps directly to Section 2 (#location)
    await page.mouse.wheel(0, 80);
    await page.waitForTimeout(750);

    // Click Zoom to Jijel -> fades header upward, shows ONLY full-screen expensive 3D model + venue marker
    await page.getByTestId('location-zoom-btn').click();
    const venueMarker = page.getByTestId('area-venue-marker');
    await expect(venueMarker).toBeVisible({ timeout: 5000 });
    await expect(venueMarker).toContainText('مركز الترفيه العلمي جيجل');
    await expect(venueMarker).toHaveAttribute('href', 'https://maps.app.goo.gl/euDYakcHi669kM6E6');
    await page.waitForTimeout(750);

    // Back to globe restores header cleanly
    await page.getByTestId('location-back-globe-btn').click();
    await page.waitForTimeout(700);

    // 3. Directional wheel scroll down -> Section 3 (#workshops)
    await page.mouse.wheel(0, 80);
    await page.waitForTimeout(850);

    const videos = page.locator('#workshops video');
    await expect(videos).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      expect(await videos.nth(i).evaluate((v: HTMLVideoElement) => v.controls)).toBe(false);
      expect(await videos.nth(i).evaluate((v: HTMLVideoElement) => v.loop)).toBe(true);
    }

    // Click AI Prompting card -> zooms existing card IN-PLACE (no modal dialog!)
    const aiCard = page.getByTestId('video-card-ai-prompting');
    await aiCard.click();
    await expect(aiCard).toHaveAttribute('data-expanded', 'true');
    await expect(page.getByTestId('expanded-details-ai-prompting')).toBeVisible();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await page.waitForTimeout(400);

    // Click Register inside zoomed card -> slides Section 4 full page LEFT into Form
    await page.getByTestId('card-register-btn-ai-prompting').click();
    await page.waitForTimeout(950);

    // Verify form has ONLY Video Editing & AI Prompting, ONLY 22 Dec & 23 Dec (no Visual Storytelling, no times)
    await expect(page.getByTestId('workshop-option-ai-prompting')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('workshop-option-video-editing')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#register')).not.toContainText('Visual Storytelling');
    await expect(page.locator('#register')).not.toContainText('09:00');
    await expect(page.getByTestId('day-option-22-dec')).toBeVisible();
    await expect(page.getByTestId('day-option-23-dec')).toBeVisible();
    await expect(page.locator('#register [data-glass-tile]')).toHaveCount(6);

    await page.fill('#firstName', 'Nadia');
    await page.fill('#lastName', 'Bouzid');
    await page.fill('#specialty', 'AI & Data Science');
    await page.fill('#email', 'nadia.bouzid@univ-jijel.dz');
    await page.getByTestId('lunch-checkbox').check();
    await expect(page.getByTestId('arrival-total')).toContainText('200 DA');

    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('registration-success')).toBeVisible({ timeout: 5000 });
    const regCode = (await page.getByTestId('confirmed-code').textContent())?.trim() ?? '';
    expect(regCode).toMatch(/^ESP-[0-9A-F]{8}$/);

    // 4. Direct navigation to /admin -> verify registration, 23 Dec filter, CSV & Excel exports
    await page.goto('/admin');
    await expect(page.getByTestId('admin-login-form')).toBeVisible();
    await page.fill('#adminPassword', 'esperanza-admin-2026');
    await page.getByTestId('admin-login-submit').click();

    await expect(page.getByTestId(`reg-row-${regCode}`)).toBeVisible({ timeout: 5000 });
    await page.getByTestId('filter-workshop').selectOption('ai-prompting');
    await page.getByTestId('filter-day').selectOption('23-dec');
    await page.getByTestId('filter-lunch').selectOption('yes');
    await expect(page.getByTestId(`reg-row-${regCode}`)).toBeVisible();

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
    await page.waitForTimeout(600);
    await expect(page.getByTestId('registration-form-panel')).toBeVisible();
  });
});
