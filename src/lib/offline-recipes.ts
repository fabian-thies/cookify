export const OFFLINE_ACCOUNT_COOKIE = 'cookify-offline-account';
const STORAGE_PREFIX = 'cookify-offline-recipe:';

export type OfflineRecipe = {
    id: number;
    title: string;
    description: string;
    servings: number;
    ingredients: {id: number; name: string; quantity: number | null; unit: string}[];
    steps: {id: number; step: string; number: number}[];
    tips: {id: number; tip: string; recipeId: number}[];
};

function accountPrefix(expectedAccount?: string): string | null {
    const prefix = `${OFFLINE_ACCOUNT_COOKIE}=`;
    const account = document.cookie.split('; ').find((entry) => entry.startsWith(prefix))?.slice(prefix.length);
    if (!account || (expectedAccount && account !== encodeURIComponent(expectedAccount))) return null;
    return `${STORAGE_PREFIX}${account}:`;
}

function readRecipe(key: string): OfflineRecipe | null {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const recipe: OfflineRecipe = JSON.parse(raw);
        // A damaged entry must not break the list or prevent other recipes from opening.
        if (!Number.isSafeInteger(recipe?.id) || !key.endsWith(`:${recipe.id}`) ||
            typeof recipe.title !== 'string' || !Number.isFinite(recipe.servings) ||
            !Array.isArray(recipe.ingredients) || !recipe.ingredients.every(entry => typeof entry?.name === 'string') ||
            !Array.isArray(recipe.steps) || !recipe.steps.every(entry => typeof entry?.step === 'string') ||
            !Array.isArray(recipe.tips) || !recipe.tips.every(entry => typeof entry?.tip === 'string')) return null;
        return recipe;
    } catch {
        return null;
    }
}

export function getOfflineRecipe(id: number, expectedAccount?: string): OfflineRecipe | null {
    const prefix = accountPrefix(expectedAccount);
    return prefix ? readRecipe(prefix + id) : null;
}

export function listOfflineRecipes(): OfflineRecipe[] {
    const prefix = accountPrefix();
    const recipes: OfflineRecipe[] = [];
    if (!prefix) return recipes;

    try {
        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith(prefix)) continue;
            const recipe = readRecipe(key);
            if (recipe) recipes.push(recipe);
        }
    } catch {
        return [];
    }

    return recipes.sort((a, b) => a.title.localeCompare(b.title));
}

export function saveOfflineRecipe(recipe: OfflineRecipe, expectedAccount: string): void {
    const prefix = accountPrefix(expectedAccount);
    if (!prefix) throw new Error('Account changed');

    const {id, title, description, servings, ingredients, steps, tips} = recipe;
    localStorage.setItem(prefix + id, JSON.stringify({id, title, description, servings, ingredients, steps, tips}));
}

export function removeOfflineRecipe(id: number, expectedAccount?: string): (() => void) | undefined {
    const prefix = accountPrefix(expectedAccount);
    if (!prefix) throw new Error('Account changed');
    const key = prefix + id;
    const previous = localStorage.getItem(key);
    localStorage.removeItem(key);
    if (!previous) return;

    // Undo must never cross accounts or replace a newer copy saved in another tab.
    return () => {
        if (accountPrefix() !== prefix) throw new Error('Account changed');
        if (localStorage.getItem(key) === null) localStorage.setItem(key, previous);
    };
}

export function clearOfflineRecipes(): void {
    removeAccountRecipes(accountPrefix());
}

// A successful account deletion also expires its cookie before the form callback.
export function prepareOfflineCleanup(): () => void {
    const prefix = accountPrefix();
    return () => removeAccountRecipes(prefix);
}

function removeAccountRecipes(prefix: string | null): void {
    if (!prefix) return;

    try {
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith(prefix)) localStorage.removeItem(key);
        }
    } catch {
        // The browser can disable storage. It must not prevent logout.
    }
}
