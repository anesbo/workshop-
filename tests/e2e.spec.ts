import { test, expect } from '@playwright/test';

test.describe('Esperanza Club Workshops — End-to-End Verification', () => {
  test('Desktop journey: triangulated mesh, glitch icons, no hint pill, 3D venue, nearly full-screen card zoom, calm lunch toggle & Admin', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    // 1. Hero checks: no Admin button, no "Move & click anywhere" pill, 6 varied-size glass icons
    await expect(page.locator('#hero')).toBeVisible();
    await expect(page.locator('header a[href="/admin"]')).toHaveCount(0);
    await expect(page.locator('#hero')).not.toContainText('Move & click anywhere');
    await expect(page.locator('#hero [data-glass-tile]')).toHaveCount(6);

    // Click to trigger small triangle splashes & mouse glow
    await page.mouse.move(480, 340);
    await page.mouse.click(480, 340);

    // 2. Scroll to Section 2 (#location) & verify Navbar hides below Hero + 3D zoom works
    await expect(page.locator('header')).toHaveAttribute('data-visible', 'true');
    await page.mouse.wheel(0, 80);
    await page.waitForTimeout(800);
    await expect(page.locator('header')).toHaveAttribute('data-visible', 'false');
    await page.getByTestId('location-zoom-btn').click();
    const venueMarker = page.getByTestId('area-venue-marker');
    await expect(venueMarker).toBeVisible({ timeout: 5000 });
    await expect(venueMarker).toHaveAttribute('href', 'https://maps.app.goo.gl/euDYakcHi669kM6E6');
    await page.getByTestId('location-back-globe-btn').click();
    await page.waitForTimeout(700);

    // 3. Scroll to Section 3 (#workshops) -> click AI Prompting -> header fades up & card zooms nearly full-screen
    await page.mouse.wheel(0, 80);
    await page.waitForTimeout(800);

    const aiCard = page.getByTestId('video-card-ai-prompting');
    await aiCard.click();
    await expect(aiCard).toHaveAttribute('data-expanded', 'true');
    await expect(page.getByTestId('expanded-details-ai-prompting')).toBeVisible();

    // 4. Register from card -> slides full Section 4 page LEFT into Form
    await page.getByTestId('card-register-btn-ai-prompting').click();
    await page.waitForTimeout(850);

    // Verify last section (#register) lands aligned cleanly at viewport top (0px)
    const regTop = await page.locator('#register').evaluate((el) => Math.abs(el.getBoundingClientRect().top));
    expect(regTop).toBeLessThanOrEqual(4);

    // Verify custom form validation error when submitting empty/wrong data
    await page.fill('#email', 'not-an-email');
    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('form-validation-banner')).toBeVisible();

    await page.fill('#firstName', 'Salma');
    await page.fill('#lastName', 'Haddad');
    await page.fill('#specialty', 'Digital Media');
    await page.fill('#email', 'salma.haddad@univ-jijel.dz');
    await expect(page.getByTestId('form-validation-banner')).toHaveCount(0);

    // Toggle calm Lunch Reservation card
    await page.locator('label[for="wantsLunch"]').click();
    await expect(page.getByTestId('arrival-total')).toContainText('200 DA');

    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('registration-success')).toBeVisible({ timeout: 5000 });
    const regCode = (await page.getByTestId('confirmed-code').textContent())?.trim() ?? '';
    expect(regCode).toMatch(/^ESP-[0-9A-F]{8}$/);

    // 5. Verify in /admin
    await page.goto('/admin');
    await expect(page.getByTestId('admin-login-form')).toBeVisible();
    await page.fill('#adminPassword', 'esperanza-admin-2026');
    await page.getByTestId('admin-login-submit').click();
    await expect(page.getByTestId(`reg-row-${regCode}`)).toBeVisible({ timeout: 5000 });

    expect(errors).toEqual([]);
  });

  test('Mobile 390x844 check: full 3D globe visible inside viewport & zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('#hero')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    await page.locator('#location').scrollIntoViewIfNeeded();
    await page.getByTestId('location-zoom-btn').click();
    await expect(page.getByTestId('area-venue-marker')).toBeVisible({ timeout: 5000 });
  });
});
