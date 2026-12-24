import type {AiRecipeResult} from '$lib/types/ai';

// Imports can omit fields that will be required when saving.
export type RecipeDraft = Pick<AiRecipeResult, 'title' | 'description' | 'image' | 'ingredients' | 'steps' | 'tags'>
    & Partial<Pick<AiRecipeResult, 'tips' | 'nutrition' | 'sourceUrl'>>
    & {cookTime: number | null; servings: number | null; difficulty: string | null};

export type ImportRecipe = (draft: RecipeDraft, signal: AbortSignal) => void | Promise<void | {missingCover: boolean}>;
