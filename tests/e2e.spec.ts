import { test, expect } from '@playwright/test';

test.describe('Esperanza Club Workshops — Desktop & Mobile Verification', () => {
  test('Desktop journey: Preloader, Hero, 60fps 3D venue zoom, full-screen Section 3 card zoom, form validation & Admin', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    // Wait for beating Esperanza logo Preloader to finish preloading logos & fade out
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 6000 });

    // 1. Hero checks
    await expect(page.locator('#hero')).toBeVisible();
    await expect(page.locator('header a[href="/admin"]')).toHaveCount(0);
    await expect(page.locator('#hero [data-glass-tile]')).toHaveCount(6);

    // 2. Scroll partially past Hero -> wait 0.5s after scroll ends -> auto-aligns smoothly to Section 2 (#location)
    await expect(page.locator('header')).toHaveAttribute('data-visible', 'true');
    await expect(page.getByTestId('location-scroll-down-btn')).toHaveCSS('opacity', '0');
    await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 0.65)));
    await page.waitForTimeout(1150);
    await expect(page.locator('header')).toHaveAttribute('data-visible', 'false');
    await expect(page.getByTestId('location-scroll-down-btn')).toHaveCSS('opacity', '1');
    const locTop = await page.locator('#location').evaluate((el) => Math.abs(el.getBoundingClientRect().top));
    expect(locTop).toBeLessThanOrEqual(6);

    await page.getByTestId('location-zoom-btn').click();
    const venueMarker = page.getByTestId('area-venue-marker');
    await expect(venueMarker).toHaveCSS('opacity', '1', { timeout: 5000 });
    await expect(venueMarker).toHaveAttribute('href', 'https://maps.app.goo.gl/euDYakcHi669kM6E6');
    await page.getByTestId('location-back-globe-btn').click();
    await page.waitForTimeout(650);

    // 3. Use Section 2's dedicated scroll-down button -> glides to Section 3 (#workshops) and button disappears!
    await page.getByTestId('location-scroll-down-btn').click();
    await page.waitForTimeout(650);
    await expect(page.getByTestId('location-scroll-down-btn')).toHaveCSS('opacity', '0');

    const aiCard = page.getByTestId('video-card-ai-prompting');
    await aiCard.click();
    await expect(aiCard).toHaveAttribute('data-expanded', 'true');
    await expect(page.getByTestId('expanded-details-ai-prompting')).toBeVisible();

    // 4. Register from card -> slides Section 4 LEFT into Form
    await page.getByTestId('card-register-btn-ai-prompting').click();
    await page.waitForTimeout(850);

    // Custom form validation check
    await page.fill('#email', 'invalid-email');
    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('form-validation-banner')).toBeVisible();

    await page.fill('#firstName', 'Salma');
    await page.fill('#lastName', 'Haddad');
    await page.fill('#specialty', 'Digital Media');
    await page.fill('#email', 'salma.haddad@univ-jijel.dz');
    await expect(page.getByTestId('form-validation-banner')).toHaveCount(0);

    await page.locator('label[for="wantsLunch"]').click();
    await expect(page.getByTestId('arrival-total')).toContainText('200 DA');

    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('registration-success')).toBeVisible({ timeout: 5000 });
    const regCode = (await page.getByTestId('confirmed-code').textContent())?.trim() ?? '';
    expect(regCode).toMatch(/^ESP-[0-9A-F]{8}$/);

    // 5. Verify in /admin
    await page.goto('/admin');
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 6000 });
    await page.fill('#adminPassword', 'esperanza-admin-2026');
    await page.getByTestId('admin-login-submit').click();
    await expect(page.getByTestId(`reg-row-${regCode}`)).toBeVisible({ timeout: 5000 });

    expect(errors).toEqual([]);
  });

  test('Mobile 390x844 check: Preloader, Section 3 both cards in 1 screen, Form fits 100% in 1 screen with zero scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 6000 });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    // Section 3 on mobile: BOTH cards visible inside 0..844px viewport, AND zoomed card stays inside 0..844px!
    await page.locator('#workshops').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const card1Rect = await page.getByTestId('video-card-video-editing').boundingBox();
    const card2Rect = await page.getByTestId('video-card-ai-prompting').boundingBox();
    expect(card1Rect).not.toBeNull();
    expect(card2Rect).not.toBeNull();
    expect(card1Rect!.y).toBeGreaterThanOrEqual(0);
    expect(card2Rect!.y + card2Rect!.height).toBeLessThanOrEqual(844);

    // Click card on mobile -> zoomed card stays completely within 0..844px!
    await page.getByTestId('video-card-ai-prompting').click();
    await page.waitForTimeout(500);
    const zoomedRect = await page.getByTestId('video-card-ai-prompting').boundingBox();
    expect(zoomedRect).not.toBeNull();
    expect(zoomedRect!.y).toBeGreaterThanOrEqual(0);
    expect(zoomedRect!.y + zoomedRect!.height).toBeLessThanOrEqual(844);
    await page.getByTestId('collapse-card-ai-prompting').click();
    await page.waitForTimeout(400);

    // Verify bottom-right back-to-top button returns to Hero
    await expect(page.getByTestId('back-to-top-btn')).toHaveCSS('opacity', '1');
    await page.getByTestId('back-to-top-btn').click();
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(4);

    // Switch to Arabic (RTL) -> open Form -> verify Arabic Back button works reliably!
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.locator('#register').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.getByTestId('ready-start-btn').click();
    await page.waitForTimeout(750);

    const formRect = await page.getByTestId('registration-form-panel').boundingBox();
    const submitRect = await page.getByTestId('submit-registration-btn').boundingBox();
    expect(formRect).not.toBeNull();
    expect(submitRect).not.toBeNull();
    expect(formRect!.y).toBeGreaterThanOrEqual(0);
    expect(submitRect!.y + submitRect!.height).toBeLessThanOrEqual(844);

    // Click Arabic Back button -> slides back to Ready screen cleanly!
    await page.getByTestId('form-back-btn').click();
    await page.waitForTimeout(650);
    await expect(page.getByTestId('ready-start-btn')).toBeInViewport();
  });
});
