import {m} from "$lib/paraglide/messages";
import {DIFFICULTIES} from "$lib/constants";

export interface CreateRecipeInput {
    title: string;
    description: string;
    sourceUrl?: string | null;
    cookTime: number;
    servings: number;
    userId: string;
    difficulty: string;
    ingredientsList: { name: string; amount: number | null; unit: string }[];
    steps: string[];
    tags: string[];
    tips: string[];
    image: string;
    visibility: "public" | "private";
    calories?: number | null;
    protein?: number | null;
    carbs?: number | null;
    fat?: number | null;
    fiber?: number | null;
}

export interface UpdateRecipeInput extends Omit<CreateRecipeInput, "image"> {
    id: number;
    image?: string;
}

export type Difficulty = typeof DIFFICULTIES[number];

export const difficultyLabels: Record<Difficulty, string> = {
    get easy() { return m["recipe.common.difficulty.easy"](); },
    get medium() { return m["recipe.common.difficulty.medium"](); },
    get hard() { return m["recipe.common.difficulty.hard"](); }
};

export const difficultySelectOptions = DIFFICULTIES.map(difficulty => ({
    value: difficulty,
    get label() { return difficultyLabels[difficulty]; }
}));
