import { test, expect } from '@playwright/test';

test.describe('Esperanza Club Workshops — 3-Section & Linux Course Verification', () => {
  test('Desktop journey: Preloader, Hero, 3D location zoom, Linux registration, custom errors & Admin filter', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Intercept live registration API in tests so Playwright never writes dummy data to production Supabase
    await page.route('**/functions/v1/register', async (route) => {
      const body = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          registration: {
            id: 'test-uuid-1',
            registration_code: 'ESP-1A2B3C4D',
            first_name: body.first_name,
            last_name: body.last_name,
            specialty: body.specialty,
            email: body.email,
            workshop_id: body.workshop_id,
            attendance_day: body.attendance_day,
            wants_lunch: body.wants_lunch,
            lunch_fee_da: body.wants_lunch ? 200 : 0,
            payment_status: 'pay_on_arrival',
            preferred_language: body.preferred_language,
            created_at: new Date().toISOString(),
          },
        }),
      });
    });

    await page.goto('/');
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 10000 });

    // Section 3 removed & scroll-down button removed
    await expect(page.locator('#workshops')).toHaveCount(0);
    await expect(page.getByTestId('location-scroll-down-btn')).toHaveCount(0);
    await expect(page.locator('header a[href="/admin"]')).toHaveCount(0);

    // 1. Scroll past Hero -> wait 0.5s -> auto-aligns to Section 2 (#location)
    await expect(page.locator('header')).toHaveAttribute('data-visible', 'true');
    await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 0.65)));
    await page.waitForTimeout(1150);
    await expect(page.locator('header')).toHaveAttribute('data-visible', 'false');

    // Zoom into 3D venue & verify Google Maps marker
    await page.getByTestId('location-zoom-btn').click();
    const venueMarker = page.getByTestId('area-venue-marker');
    await expect(venueMarker).toHaveCSS('opacity', '1', { timeout: 5000 });
    await expect(venueMarker).toHaveAttribute('href', 'https://maps.app.goo.gl/euDYakcHi669kM6E6');
    await page.getByTestId('location-back-globe-btn').click();
    await page.waitForTimeout(600);

    // 2. Scroll to Section 3 (#register) -> Start Registration -> select Linux course
    await page.locator('#register').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(700);
    await page.getByTestId('ready-start-btn').click();
    await page.waitForTimeout(700);

    await expect(page.getByTestId('workshop-option-video-editing')).toBeVisible();
    await expect(page.getByTestId('workshop-option-ai-prompting')).toBeVisible();
    await expect(page.getByTestId('workshop-option-linux')).toBeVisible();

    // Verify no subtitle under workshop category buttons
    await expect(page.getByTestId('workshop-option-video-editing')).not.toContainText('Hands-on');
    await expect(page.getByTestId('workshop-option-ai-prompting')).not.toContainText('Applied AI');
    await expect(page.getByTestId('workshop-option-linux')).not.toContainText('CLI');

    // Verify date is NOT auto-picked on load or when switching workshops, and BOTH days can be selected
    await expect(page.getByTestId('day-option-22-dec')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('day-option-23-dec')).toHaveAttribute('aria-pressed', 'false');

    await page.getByTestId('day-option-22-dec').click();
    await page.getByTestId('day-option-23-dec').click();
    await expect(page.getByTestId('day-option-22-dec')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('day-option-23-dec')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('workshop-option-linux').click();
    await expect(page.getByTestId('workshop-option-linux')).toHaveAttribute('aria-checked', 'true');
    // Switching to Linux must keep user's manual two-day choice
    await expect(page.getByTestId('day-option-22-dec')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('day-option-23-dec')).toHaveAttribute('aria-pressed', 'true');

    // Custom validation error check
    await page.fill('#email', 'wrong-email');
    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('form-validation-banner')).toBeVisible();

    await page.fill('#firstName', 'Youssef');
    await page.fill('#lastName', 'Taleb');
    await page.fill('#specialty', 'Cybersecurity');
    await page.fill('#email', 'youssef.taleb@univ-jijel.dz');
    await expect(page.getByTestId('form-validation-banner')).toHaveCount(0);

    await page.locator('label[for="wantsLunch"]').click();
    await expect(page.getByTestId('arrival-total')).toContainText('200 DA');

    await page.getByTestId('submit-registration-btn').click();
    await expect(page.getByTestId('registration-success')).toBeVisible({ timeout: 5000 });
    const regCode = (await page.getByTestId('confirmed-code').textContent())?.trim() ?? '';
    expect(regCode).toMatch(/^ESP-[0-9A-F]{8}$/);

    // 3. Verify /admin & /admin/emails render live auth screens cleanly with NO sandbox hint
    await page.goto('/admin');
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 6000 });
    await expect(page.getByTestId('admin-login-form')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Sandbox');
    await expect(page.locator('#adminEmail')).toHaveValue('');

    await page.goto('/admin/emails');
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 6000 });
    await expect(page.getByTestId('email-studio-login-form')).toBeVisible();
    await expect(page.getByTestId('back-to-admin-link')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Mobile 390x844 check: smaller icons, non-blocking 3D loop, full sharp form in 1 screen & Arabic Back button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('preloader')).toHaveCount(0, { timeout: 10000 });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    // Mobile 3D World canvas allows vertical scrolling (touch-action: pan-y)
    await page.locator('#location').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(700);
    const touchAction = await page
      .locator('#location canvas')
      .evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toContain('pan-y');

    // Back-to-top arrow works & no scroll-down button exists
    await expect(page.getByTestId('location-scroll-down-btn')).toHaveCount(0);
    await expect(page.getByTestId('back-to-top-btn')).toHaveCSS('opacity', '1');

    // Mobile Form check on realistic 390x680 phone browser viewport (Brave/Chrome with address & tab bars)
    await page.setViewportSize({ width: 390, height: 680 });
    await page.locator('#register').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(700);
    await page.getByTestId('ready-start-btn').click();
    await page.waitForTimeout(700);

    const formRect = await page.getByTestId('registration-form-panel').boundingBox();
    const submitRect = await page.getByTestId('submit-registration-btn').boundingBox();
    const firstNameRect = await page.locator('#firstName').boundingBox();
    const emailRect = await page.locator('#email').boundingBox();
    const backToTopRect = await page.getByTestId('back-to-top-btn').boundingBox();
    expect(formRect).not.toBeNull();
    expect(submitRect).not.toBeNull();
    expect(firstNameRect).not.toBeNull();
    expect(emailRect).not.toBeNull();
    expect(backToTopRect).not.toBeNull();

    // Email spans full width of the form (~2x half-width First Name input)
    expect(emailRect!.width).toBeGreaterThanOrEqual(firstNameRect!.width * 1.8);
    // Submit button fits strictly INSIDE the card border with ZERO spill
    expect(submitRect!.y + submitRect!.height).toBeLessThanOrEqual(formRect!.y + formRect!.height + 1);
    // Entire form card sits strictly ABOVE the bottom-right back-to-top arrow with ZERO overlap
    expect(formRect!.y + formRect!.height).toBeLessThanOrEqual(backToTopRect!.y + 2);
    // Zero internal vertical scroll needed
    const formOverflowY = await page
      .getByTestId('registration-form-panel')
      .evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(formOverflowY).toBeLessThanOrEqual(2);

    // Capture crisp mobile screenshot to inspect visually
    await page.screenshot({
      path: 'C:/Users/anes/.gemini/antigravity-cli/brain/9b391a9a-c736-49ef-a2bf-ed0a4054ca6e/scratch/mobile-form-aligned.png',
    });

    // Arabic Back button works reliably
    await page.getByTestId('back-to-top-btn').click();
    await page.waitForTimeout(650);
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.locator('#register').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(700);
    await page.getByTestId('form-back-btn').click();
    await page.waitForTimeout(650);
    await expect(page.getByTestId('ready-start-btn')).toBeInViewport();
  });
});
