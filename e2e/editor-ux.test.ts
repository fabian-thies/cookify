import {expect, test, type Locator} from '@playwright/test';

// Use an English test account. The editor tests never save a recipe.
test.use({
    storageState: process.env.PLAYWRIGHT_STORAGE_STATE,
    viewport: {width: 320, height: 568},
    hasTouch: true,
    // Keep simulated imports on page.route, including after WebKit has loaded the page.
    serviceWorkers: 'block'
});
test.skip(!process.env.PLAYWRIGHT_STORAGE_STATE, 'Requires a signed-in test account');

const imported = {
    title: 'Fruit salad', description: 'With yogurt', image: null, cookTime: 0, servings: 2, difficulty: 'easy',
    ingredients: [{name: 'Bananas', unit: '', amount: 1.5}], steps: ['Mix and serve.'], tags: []
};

async function expectUnobscured(field: Locator) {
    await expect.poll(() => field.evaluate(element => {
        const {left, top, width, height} = element.getBoundingClientRect();
        return document.elementFromPoint(left + width / 2, top + height / 2) === element;
    })).toBe(true);
}

test.beforeEach(async ({page}) => {
    await page.goto('/recipe/create');
    await expect(page.getByRole('button', {name: 'Import', exact: true})).toBeEnabled({timeout: 15000});
});

test('opening a select below the fold keeps the page in place and links its listbox', async ({page}) => {
    const trigger = page.locator('#visibility');
    const before = await trigger.evaluate(async element => {
        await document.fonts.ready;
        element.scrollIntoView({block: 'center', behavior: 'instant'});
        return window.scrollY;
    });
    await trigger.tap();
    const list = page.getByRole('listbox', {name: 'Visibility'});
    await expect(list).toBeInViewport({ratio: 0.95});
    await expect(trigger).toHaveAttribute('aria-controls', (await list.getAttribute('id'))!);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, 0);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveText('Private');
    await expect(list).toBeHidden();
    await expect(trigger).toBeFocused();
});

test('long tags fit and navigating up keeps the last suggestion in view', async ({page}) => {
    const input = page.locator('#tagInput');
    await input.click();
    await input.fill('x'.repeat(50));
    await input.press('Enter');
    await expect(page.locator('#remove-tag-0')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await input.press('ArrowUp');
    const last = page.getByRole('listbox').getByRole('option').last();
    await expect(last).toHaveAttribute('aria-selected', 'true');
    await expect(last).toBeInViewport({ratio: 0.95});
    await expectUnobscured(input);
    await input.press('Enter');
    await expect(page.locator('[name="tags[]"]')).toHaveCount(2);
    await expect(input).toBeFocused();
});

test('ingredient controls retain values and focus when adding, reordering and removing rows', async ({page}) => {
    await page.locator('#ingredients-0-ingredient').fill('Flour');
    await page.locator('#ingredients-0-amount').fill('0.5');
    await page.locator('#ingredients-0-unit').fill('kg');
    await page.getByRole('button', {name: 'Add ingredient'}).click();
    await expect(page.locator('#ingredients-1-ingredient')).toBeFocused();
    await page.locator('#ingredients-1-ingredient').fill('Sugar');
    await page.getByRole('button', {name: 'Move up: Ingredient 2'}).click();
    await expect(page.getByRole('button', {name: 'Move down: Ingredient 1'})).toBeFocused();
    await expect(page.locator('#ingredients-1-unit')).toHaveValue('kg');
    await expect(page.locator('#ingredients-1-amount')).toHaveValue('0.5');
    await page.getByRole('button', {name: 'Delete: Ingredient 1'}).click();
    await expect(page.locator('#ingredients-0-ingredient')).toBeFocused();
    await expect(page.locator('#ingredients-0-ingredient')).toHaveValue('Flour');
});

test('closing a pending import cancels it and leaves the current draft intact', async ({page}) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/recipes/scrape', async route => {
        await pending;
        await route.fulfill({json: imported});
    });

    const title = page.locator('#title');
    await title.fill('Original');
    const trigger = page.getByRole('button', {name: 'Import', exact: true});
    await trigger.click();
    const url = page.locator('#import-url');
    await url.fill('https://example.com/recipe');
    const request = page.waitForRequest('**/api/recipes/scrape');
    await url.press('Enter');
    const scrape = await request;
    await expect(url).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(trigger).toBeFocused();
    await title.fill('Updated draft');
    release();
    expect(await scrape.response()).toBeNull();
    await expect(title).toHaveValue('Updated draft');
});

test('zero minutes and private visibility survive import, invalid nutrition reopens on save', async ({page}) => {
    await page.route('**/api/recipes/scrape', route => route.fulfill({json: imported}));
    await page.route('**/recipe/create?*', route => route.abort());
    await page.locator('#visibility').click();
    await page.getByRole('option', {name: 'Private'}).click();
    await page.getByRole('button', {name: 'Import', exact: true}).click();
    await page.locator('#import-url').fill('https://example.com/recipe');
    await page.locator('#import-url').press('Enter');
    await expect(page.locator('#cookTime')).toHaveValue('0');
    await expect(page.locator('#visibility')).toHaveText('Private');
    const nutrition = page.locator('summary').filter({hasText: 'Nutrition'});
    await nutrition.click();
    await page.locator('#fiber').fill('-1');
    await nutrition.click();
    await page.getByRole('button', {name: 'Save recipe'}).click();
    await expect(page.locator('#fiber')).toBeFocused();
    await expectUnobscured(page.locator('#fiber'));
});

test('an active import URL remains reachable as the available height changes', async ({page}) => {
    await page.setViewportSize({width: 568, height: 320});
    await page.getByRole('button', {name: 'Import', exact: true}).tap();
    const field = page.locator('#import-url');
    await field.tap();
    await field.fill('https://example.com/recipe');
    await page.setViewportSize({width: 568, height: 151});
    await expect(field).toBeInViewport({ratio: 0.99});
    await expectUnobscured(field);
    await page.setViewportSize({width: 568, height: 320});
    await expect(field).toHaveValue('https://example.com/recipe');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
});
