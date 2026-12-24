import {expect, test} from '@playwright/test';

test.use({serviceWorkers: 'block', storageState: process.env.PLAYWRIGHT_STORAGE_STATE, timezoneId: 'Europe/Berlin'});
test.skip(!process.env.PLAYWRIGHT_STORAGE_STATE, 'Requires an authenticated test account');

const week = '/meal-plan?week=2030-10-21';

test('week navigation survives a clock change, reload and return to today', async ({page}) => {
    await page.goto(week);
    const days = page.locator('main time[datetime]');
    await expect(days).toHaveCount(7, {timeout: 15_000});
    await expect(days.first()).toHaveAttribute('datetime', '2030-10-21');
    await expect(days.last()).toHaveAttribute('datetime', '2030-10-27');

    await page.getByRole('button', {name: 'Next week'}).click();
    await expect(days.first()).toHaveAttribute('datetime', '2030-10-28');
    await page.reload();
    await expect(days.last()).toHaveAttribute('datetime', '2030-11-03');

    await page.getByRole('button', {name: 'Today', exact: true}).click();
    await expect(page).toHaveURL(/\/meal-plan$/);
    await expect(page.locator('main time[aria-current="date"]')).toHaveCount(1);
    await expect(page.getByRole('region').filter({has: page.locator('time[aria-current="date"]')})).toBeFocused();
});

test('a failed plan never appears as an empty week and can be retried', async ({page}) => {
    const route = '**/_app/remote/**/getMealPlan*';
    await page.route(route, request => request.abort());
    await page.goto(week);
    const retry = page.getByRole('button', {name: 'Try again'});
    await expect(retry).toBeVisible({timeout: 15_000});
    await expect(page.locator('main time[datetime]')).toHaveCount(0);
    await page.unroute(route);
    await retry.click();
    await expect(page.locator('main time[datetime]')).toHaveCount(7);
});

test('a narrow screen opens the picker for the selected day and the list in its own view', async ({page}) => {
    await page.setViewportSize({width: 320, height: 568});
    await page.goto(week);
    const day = page.getByRole('region', {name: /Thursday/});
    const shopping = page.getByRole('button', {name: 'Shopping List', exact: true});
    await shopping.click();
    const list = page.getByRole('region', {name: 'Shopping List'});
    await expect(list.getByRole('heading', {name: 'Shopping List'})).toBeFocused();
    await expect(day).not.toBeVisible();
    await list.getByRole('button', {name: 'Share list'}).click();
    await expect(list.getByRole('textbox', {name: 'Username'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.keyboard.press('Escape');
    await expect(shopping).toBeFocused();
    await expect(day).toBeVisible();

    const add = day.getByRole('button', {name: /Add recipe for Thursday/});
    await add.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('searchbox')).toBeVisible();
    await expect(dialog).toContainText('Thursday');
    await page.keyboard.press('Escape');
    await expect(add).toBeFocused();
});

test('desktop picker supports keyboard selection, day changes and cancel without saving', async ({page}) => {
    test.skip(!process.env.PLAYWRIGHT_TEST_RECIPE_ID, 'Requires a test account with an owned recipe');
    await page.setViewportSize({width: 1024, height: 768});
    await page.goto(week);
    const add = page.getByRole('button', {name: 'Add recipe', exact: true});
    await add.click();
    const picker = page.getByRole('region', {name: 'Choose a recipe'});
    const search = picker.getByRole('searchbox');
    await expect(search).toBeFocused();
    const mine = picker.getByRole('button', {name: 'Mine'});
    await mine.press('Enter');
    const recipe = picker.locator('button[draggable=true]').first();
    await recipe.press('Enter');
    const dialog = page.getByRole('dialog');
    const days = dialog.getByRole('radio');
    await expect(days).toHaveCount(7);
    await days.first().press('ArrowRight');
    await expect(days.nth(1)).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(recipe).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(add).toBeFocused();
});
