import {expect, test, type Page} from '@playwright/test';

test.use({
    storageState: process.env.PLAYWRIGHT_STORAGE_STATE,
    viewport: {width: 320, height: 568},
    hasTouch: true,
    // A worker can take over POST requests from page.route in WebKit.
    serviceWorkers: 'block',
    reducedMotion: 'reduce'
});
test.skip(!process.env.PLAYWRIGHT_STORAGE_STATE, 'Requires a signed-in test account');

async function expectPageFits(page: Page) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()?.width);
}

test('keyboard navigation reaches content and restores focus from the profile menu', async ({page}) => {
    await page.goto('/favorites');
    await expect(page.getByRole('searchbox')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', {name: 'Skip to content'})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();

    const trigger = page.getByRole('button', {name: /^Profile · /});
    await expect(trigger).toBeEnabled();
    await trigger.press('Enter');
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', {name: 'Settings'})).toHaveAttribute('href', '/settings');
    await expect(menu.locator('a a, a button, button a, button button')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();

    for (const width of [320, 768, 1024, 1920, 3440]) {
        await page.setViewportSize({width, height: 780});
        const links = page.getByRole('navigation').getByRole('link');
        await expect(links).toHaveCount(5);
        await expect(links.filter({hasText: 'Favorites'})).toHaveAttribute('aria-current', 'page');
        for (const link of await links.all()) {
            await expect(link).toBeInViewport({ratio: 0.99});
            expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        await expectPageFits(page);
    }
});
