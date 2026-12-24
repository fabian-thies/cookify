import {expect, test} from '@playwright/test';

// These checks use an English-speaking administrator. Never send a restore request
// or create, modify or delete any user data on the configured instance.
test.use({
    storageState: process.env.PLAYWRIGHT_ADMIN_STORAGE_STATE,
    serviceWorkers: 'block',
    viewport: {width: 320, height: 568},
    hasTouch: true,
    reducedMotion: 'reduce'
});
test.skip(!process.env.PLAYWRIGHT_ADMIN_STORAGE_STATE, 'Requires a signed-in administrator');

test('all sections fit, support keyboard navigation and survive a reload', async ({page}) => {
    await page.goto('/administration');
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveCount(5);
    for (const tab of await tabs.all()) {
        await expect(tab).toBeInViewport({ratio: 0.99});
        await expect(tab).toBeEnabled();
        expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await tabs.first().press('ArrowRight');
    await expect(page.getByRole('tab', {name: 'Users'})).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/tab=users/);
    await page.reload();
    await expect(page.getByRole('tab', {name: 'Users'})).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('table')).toBeVisible();
    for (const width of [320, 390, 768, 1280]) {
        await page.setViewportSize({width, height: 800});
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        expect(await page.getByRole('table').evaluate(table => table.scrollWidth <= table.clientWidth + 1)).toBe(true);
    }
});

test('user and tag list errors have a working retry and a way out of empty results', async ({page}) => {
    await page.route('**/_app/remote/**/getUsers*', route => route.abort(), {times: 1});
    await page.goto('/administration?tab=users');
    await expect(page.getByRole('alert')).toContainText('Could not load users.');
    await page.getByRole('button', {name: 'Try again'}).click();
    await expect(page.getByRole('table')).toBeVisible();
    const search = page.getByRole('searchbox');
    await search.fill('no-matching-account-' + Date.now());
    await expect(page.getByText('No matching users.')).toBeVisible();
    await search.press('Escape');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await expect(page.getByRole('table')).toBeVisible();

    await page.route('**/_app/remote/**/getAdminTags*', route => route.abort(), {times: 1});
    await page.getByRole('tab', {name: 'Tags'}).tap();
    await expect(page.getByRole('alert')).toContainText('Could not load tags.');
    await page.getByRole('button', {name: 'Try again'}).tap();
    await search.fill('no-matching-tag-' + Date.now());
    await page.getByRole('button', {name: 'Show all tags'}).tap();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
});

test('the backup summary can be read with a keyboard and closed without importing', async ({page}) => {
    let imports = 0;
    await page.route('**/administration/backup/import', route => {
        imports++;
        return route.abort();
    });
    await page.route('**/administration/backup/preview', route => route.fulfill({
        json: {users: 3, recipes: 21, collections: 4, notes: 6, mealPlan: 5, shoppingList: 10, passkeys: 1}
    }));
    await page.goto('/administration?tab=backups');
    await expect(page.getByRole('tab', {name: 'Backups'})).toBeEnabled();
    const input = page.locator('#backup-file');
    await input.setInputFiles({name: 'wrong.txt', mimeType: 'text/plain', buffer: Buffer.from('not a zip')});
    await expect(page.getByRole('alert')).toContainText('Invalid backup file');
    await page.route('**/administration/backup/preview', route => route.fulfill({status: 413}), {times: 1});
    const filename = 'Cookify-' + 'W'.repeat(60) + '.ZIP';
    await input.setInputFiles({name: filename, mimeType: 'application/zip', buffer: Buffer.from('preview')});
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('exceeds the upload limit');
    await expect.poll(() => alert.evaluate(element => {
        const {left, width, bottom} = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(left + width / 2, bottom - 2));
    })).toBe(true);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', {name: 'Try again'}).tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading')).toBeFocused();
    const details = dialog.getByRole('region');
    const archive = details.getByText(filename, {exact: true});
    await expect(archive).toBeInViewport({ratio: 0.99});
    expect(await archive.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await expect(details).toHaveAttribute('tabindex', '0');
    await page.keyboard.press('Tab');
    await expect(details).toBeFocused();
    await page.keyboard.press('End');
    await expect(details.locator('dd').last()).toBeInViewport({ratio: 0.99});
    await dialog.getByRole('button', {name: /continue/i}).tap();
    await expect(dialog.getByRole('heading')).toBeFocused();
    await dialog.getByRole('button', {name: /back to preview/i}).tap();
    await expect(details.locator('dd').first()).toBeInViewport({ratio: 0.99});
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Select backup file'})).toBeFocused();
    expect(imports).toBe(0);
});
