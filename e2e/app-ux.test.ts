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

test('filter drafts can be cancelled, applied, reloaded and removed on a narrow phone', async ({page}) => {
    const tag = 'W'.repeat(50);
    await page.goto('/recipe/search?tag=' + tag);
    const removeTag = page.getByRole('button', {name: new RegExp(tag)});
    await expect(removeTag).toBeInViewport({ratio: 0.99});
    await expectPageFits(page);
    await removeTag.tap();
    await expect(page).toHaveURL(/\/recipe\/search$/);

    const filter = page.getByRole('button', {name: 'Filter', exact: true});
    await expect(filter).toBeFocused();
    await filter.tap();
    const dialog = page.getByRole('dialog');
    const mine = dialog.getByRole('checkbox', {name: 'Only my recipes'});
    await mine.tap();
    await page.keyboard.press('Escape');
    await expect(filter).toBeFocused();
    await filter.tap();
    await expect(mine).not.toBeChecked();
    await dialog.getByRole('combobox').first().tap();
    await page.getByRole('option', {name: 'Easy', exact: true}).tap();
    await mine.tap();
    await dialog.getByRole('button', {name: 'Show results'}).tap();
    await expect(page).toHaveURL(/difficulty=easy/);
    await expect(page).toHaveURL(/author=user/);
    await page.reload();
    await expect(page.getByRole('button', {name: /^Remove filter/})).toHaveCount(2);
    await page.getByRole('button', {name: 'Reset all'}).tap();
    await expect(page).toHaveURL(/\/recipe\/search$/);
    await expectPageFits(page);
});

test('settings expose localized errors, keep edits after cancelled navigation and reset cleanly', async ({page}) => {
    await page.goto('/settings');
    const username = page.getByRole('textbox', {name: 'Username', exact: true});
    const save = page.getByRole('button', {name: 'Save profile'});
    await expect(username).toBeEditable();
    const original = await username.inputValue();
    await expect(save).toBeDisabled();
    await username.fill('?');
    await expect(username).toHaveValue('?');
    await save.click();
    await expect(username).toBeFocused();
    await expect(username).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert')).toContainText('3');
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('navigation').getByRole('link', {name: 'Recipes'}).tap();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(username).toHaveValue('?');
    await page.getByRole('button', {name: 'Discard changes'}).tap();
    await expect(username).toHaveValue(original);
    await expect(save).toBeDisabled();
    const changePassword = page.getByRole('button', {name: 'Change password'});
    await changePassword.tap();
    await expect(changePassword).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#password').fill('short');
    await save.tap();
    await expect(page.locator('#currentPassword')).toBeFocused();
    await page.locator('#currentPassword').fill('example');
    await save.tap();
    await expect(page.locator('#password')).toBeFocused();
    await expect(page.getByRole('alert')).toContainText('At least 10 characters');
    await page.getByRole('button', {name: 'Discard changes'}).tap();
    await expect(page.locator('#currentPassword')).toHaveCount(0);
    await expectPageFits(page);
});

test('a new collection supports retry, membership changes and safe deletion', async ({page}) => {
    test.skip(!process.env.PLAYWRIGHT_TEST_RECIPE_ID, 'Requires at least one test recipe');
    const name = 'Test collection ' + Date.now();
    const dialog = page.getByRole('dialog');
    await page.goto('/collection');
    await page.getByRole('button', {name: 'New collection'}).click();
    const field = dialog.getByRole('textbox');
    await expect(field).toBeFocused();
    await field.fill('  ');
    await expect(dialog.getByRole('button', {name: 'Create'})).toBeDisabled();
    await field.fill(name);
    await field.press('Enter');
    await expect(page.getByRole('heading', {name, exact: true})).toBeVisible();
    const collectionUrl = page.url();
    try {
        await page.getByRole('button', {name: 'Add recipes'}).click();
        const item = dialog.locator('[data-recipe]').first();
        await page.route('**/_app/remote/**/setCollectionRecipe*', route => route.abort(), {times: 1});
        await item.tap();
        await expect(dialog.getByRole('alert')).toBeVisible();
        await expect(item).toHaveAttribute('aria-pressed', 'false');
        await item.tap();
        await expect(item).toHaveAttribute('aria-pressed', 'true');
        await dialog.getByRole('button', {name: 'Done'}).tap();
        await page.reload();
        await expect(page.locator('main h2')).toHaveCount(1);
        await page.getByRole('button', {name: 'Select recipes'}).tap();
        await expect(item).toHaveAttribute('aria-pressed', 'true');
        await item.tap();
        await expect(item).toHaveAttribute('aria-pressed', 'false');
        await dialog.getByRole('button', {name: 'Done'}).tap();
        await expect(page.locator('main h2')).toHaveCount(0);
        const rename = page.getByRole('button', {name: 'Rename'});
        await rename.tap();
        await field.fill('Unfinished');
        await page.keyboard.press('Escape');
        await expect(rename).toBeFocused();
        await expect(page.getByRole('heading', {name, exact: true})).toBeVisible();
    } finally {
        // Only remove the collection created by this test, including after a failed check.
        await page.goto(collectionUrl);
        await expect(page.getByRole('heading', {name, exact: true})).toBeVisible();
        await page.getByRole('button', {name: 'Delete collection'}).click();
        await expect(dialog).toContainText(name);
        await dialog.getByRole('button', {name: 'Delete collection'}).click();
        await expect(page).toHaveURL(/\/collection$/);
        await expect(page.getByRole('link', {name})).toHaveCount(0);
    }
});

test('Back returns to the selected recipe in a filtered list', async ({page}) => {
    const id = process.env.PLAYWRIGHT_TEST_RECIPE_ID;
    test.skip(!id, 'Requires an owned recipe');
    await page.goto('/recipe/search?author=user');
    const card = page.locator('main a[href="/recipe/' + id + '"]');
    const more = page.getByRole('button', {name: 'Load more', exact: true});
    await expect(page.locator('main a[data-list-item]').first()).toBeVisible();
    while (!await card.count() && await more.isVisible()) {
        const links = page.locator('main a[data-list-item]');
        const count = await links.count();
        await more.click();
        await expect.poll(() => links.count()).toBeGreaterThan(count);
    }
    await expect(card).toBeVisible();
    const count = await page.locator('main a[data-list-item]').count();
    await card.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp('/recipe/' + id + '$'));
    await expect(page.getByRole('heading', {level: 1})).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/author=user/);
    await expect(page.locator('main a[data-list-item]')).toHaveCount(count);
    await expect(card).toBeFocused();
    await expect(card).toBeInViewport({ratio: 0.99});
});

test('download errors remain visible next to the selected format above mobile navigation', async ({page}) => {
    await page.route('**/settings/export/cookbook.*', route => route.abort());
    await page.goto('/settings');
    await expect(page.getByRole('button', {name: /^Profile · /})).toBeEnabled();
    for (const [width, height] of [[320, 568], [568, 320]]) {
        await page.setViewportSize({width, height});
        for (const format of ['PDF', 'ZIP']) {
            const link = page.getByRole('link', {name: 'Download as ' + format});
            await link.tap();
            const error = page.getByRole('alert');
            await expect(error).toContainText('Download failed');
            await expect(link).toHaveAttribute('aria-disabled', 'false');
            await expect.poll(() => error.evaluate(element => {
                const {left, width, top, bottom} = element.getBoundingClientRect();
                return [top + 2, bottom - 2].every(y =>
                    element.contains(document.elementFromPoint(left + width / 2, y)));
            })).toBe(true);
            await expect(link).toBeInViewport({ratio: 0.99});
        }
    }
});

test('install offers stay out of forms and respect dismissal after navigation', async ({page}) => {
    await page.goto('/settings');
    await expect(page.getByRole('button', {name: /^Profile · /})).toBeEnabled();
    await page.evaluate(() => localStorage.removeItem('cookify-install-dismissed-at'));
    const offer = () => page.evaluate(() => {
        const event = Object.assign(new Event('beforeinstallprompt', {cancelable: true}), {
            prompt: async () => {},
            userChoice: Promise.resolve({outcome: 'dismissed'})
        });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    });
    const install = page.getByRole('region', {name: 'Install Cookify'});
    expect(await offer()).toBe(true);
    await expect(install).toHaveCount(0);
    await page.getByRole('link', {name: 'cookify', exact: true}).tap();
    await expect(install).toBeInViewport({ratio: 0.99});
    await expectPageFits(page);
    await install.getByRole('button', {name: 'Close', exact: true}).tap();
    await expect(install).toHaveCount(0);
    expect(await offer()).toBe(true);
    await expect(install).toHaveCount(0);
});

test('typing and clearing a search updates results and the address across Back', async ({page}) => {
    await page.goto('/recipe/search');
    const field = page.getByRole('searchbox');
    await expect(field).toBeVisible();
    const card = page.locator('main a[data-list-item]').first();
    await expect(card).toBeVisible();
    const word = (await card.locator('h2').innerText()).match(/[\p{L}\p{N}]+/u)?.[0];
    test.skip(!word, 'Requires a recipe with searchable text in its title');
    await field.pressSequentially(word!);
    await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(word);
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(/\/recipe\/\d+$/);
    await page.goBack();
    await expect(field).toHaveValue(word!);
    await expect(card).toBeVisible();
    await field.press('Escape');
    await expect(page).toHaveURL(/\/recipe\/search$/);
    await expect(field).toHaveValue('');
});

test('local searches retain edits to an existing query and reset from an empty result', async ({page}) => {
    await page.goto('/collection?q=Test');
    const search = page.getByRole('searchbox');
    await expect(page.getByRole('button', {name: 'New collection'})).toBeVisible();
    test.skip(await page.getByText('No collections yet.', {exact: true}).isVisible(), 'Requires an existing collection');
    await expect(search).toHaveValue('Test');
    await search.press('End');
    await search.pressSequentially('missing0001');
    await expect(search).toHaveValue('Testmissing0001');
    await expect(page.getByRole('status')).toContainText('No matching collections');
    await search.press('Escape');
    await expect(page).toHaveURL(/\/collection$/);
    await expect(page.locator('main a[data-list-item]').first()).toBeVisible();
});
