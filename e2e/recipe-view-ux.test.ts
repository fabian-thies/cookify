import {expect, test} from '@playwright/test';

const recipeId = process.env.PLAYWRIGHT_TEST_RECIPE_ID;
test.use({storageState: process.env.PLAYWRIGHT_STORAGE_STATE, viewport: {width: 320, height: 568}});
test.skip(!recipeId || !process.env.PLAYWRIGHT_STORAGE_STATE, 'Requires a test account and a recipe');

test('servings remain editable and follow the recipe into and out of cook mode', async ({page}) => {
    await page.goto(`/recipe/${recipeId}`);
    const servings = page.getByRole('spinbutton', {name: 'Servings'});
    await servings.fill('');
    await expect(servings).toHaveValue('');
    await servings.fill('1');
    await expect(page.getByRole('button', {name: 'Decrease servings'})).toBeDisabled();
    await expect(page.getByText('1 serving', {exact: true})).toBeVisible();
    await servings.fill('10000');
    await servings.blur();
    await expect(servings).toHaveValue('1');
    await page.getByRole('link', {name: 'Cook Mode', exact: true}).click();
    await page.getByRole('button', {name: '1 min', exact: true}).click();
    const ingredients = page.getByRole('button', {name: 'Ingredients', exact: true});
    await ingredients.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Serves 1');
    await dialog.getByRole('button', {name: 'Increase servings'}).click();
    await expect(dialog).toContainText('Serves 2');
    await page.keyboard.press('Escape');
    await expect(ingredients).toBeFocused();
    await expect(page.getByRole('timer')).toHaveCount(1);
    await expect(page).toHaveURL(/\?servings=2$/);
    await page.getByRole('button', {name: 'Exit', exact: true}).click();
    await expect(servings).toHaveValue('2');
});

test('collection picker fits the screen and returns keyboard focus to More', async ({page}) => {
    await page.goto(`/recipe/${recipeId}`);
    const more = page.getByRole('button', {name: 'More', exact: true});
    await more.click();
    await page.getByRole('menuitem', {name: 'Collections'}).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('textbox', {name: 'New collection', exact: true})).toBeEditable();
    await expect(dialog).toBeInViewport({ratio: 0.99});
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
});

test('unsaved notes survive a cancelled navigation', async ({page}) => {
    await page.goto(`/recipe/${recipeId}`);
    const note = page.getByRole('textbox', {name: 'Personal note'});
    const draft = (await note.inputValue()) === 'Draft' ? 'Second draft' : 'Draft';
    await note.fill(draft);
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('link', {name: 'Cook Mode', exact: true}).click();
    await expect(note).toHaveValue(draft);
    await expect(page).toHaveURL(new RegExp(`/recipe/${recipeId}$`));
});

for (const [width, height] of [[320, 568], [844, 390]]) {
    test(`multiple timers leave room to read the current step at ${width} × ${height}`, async ({page}) => {
        await page.setViewportSize({width, height});
        await page.goto(`/recipe/${recipeId}/cook`);
        for (const minutes of [1, 3, 5, 10, 15]) {
            const preset = page.getByRole('button', {name: `${minutes} min`, exact: true});
            await expect(preset).toBeInViewport({ratio: 0.99});
            await preset.click();
        }
        await expect(page.getByRole('timer')).toHaveCount(5);
        await expect(page.getByRole('heading', {name: /^Step 1 of /})).toBeInViewport();
        await expect(page.getByRole('button', {name: 'Exit', exact: true})).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
}
