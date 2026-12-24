<script lang="ts">
    import {page} from "$app/state";
    import {m} from "$lib/paraglide/messages";
    import {getRecipeForEdit} from "$lib/functions/recipe.remote";
    import type {AiRecipeResult} from "$lib/types/ai";
    import RecipeEditor from "$lib/components/recipe/form/RecipeEditor.svelte";
    import AiEditDialog from "$lib/components/recipe/import/AiEditDialog.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import {Spinner} from "$lib/components/ui/spinner";

    const {data} = $props();
    const aiEnabled = $derived(!!data.ai?.configured && !!data.ai?.enabled);
    const recipeId = $derived(Number(page.params.recipeId));
    let draft = $state<AiRecipeResult>();
    let visibility = $state("public");
    let sourceUrl = $state("");
    let failed = $state(false);

    async function loadRecipe(id: number) {
        failed = false;
        draft = undefined;
        try {
            const recipe = await getRecipeForEdit({recipeId: id}).run();
            if (id !== recipeId) return;
            visibility = recipe.visibility;
            sourceUrl = recipe.sourceUrl ?? "";
            draft = {
                title: recipe.title,
                description: recipe.description,
                image: recipe.image,
                cookTime: recipe.cookingTime,
                servings: recipe.servings,
                difficulty: recipe.difficulty,
                ingredients: recipe.ingredients.map(({name, quantity, unit}) => ({name, amount: quantity, unit})),
                steps: recipe.steps.map(({step}) => step),
                tags: recipe.tags.map(({name}) => name),
                tips: recipe.tips.map(({tip}) => tip),
                nutrition: {
                    calories: recipe.calories,
                    protein: recipe.protein,
                    carbs: recipe.carbs,
                    fat: recipe.fat,
                    fiber: recipe.fiber
                },
                sourceUrl: null
            };
        } catch {
            if (id === recipeId) failed = true;
        }
    }

    $effect(() => {
        const id = recipeId;
        queueMicrotask(() => loadRecipe(id));
    });

    function applyAiRecipe(result: AiRecipeResult) {
        // Preserve the cover, link and chosen visibility when updating the editable fields.
        draft = {...result, image: draft?.image ?? null, sourceUrl: null};
    }
</script>

<svelte:head>
    <title>{m["recipe.form.editTitle"]()} · Cookify</title>
</svelte:head>

{#if draft}
    <RecipeEditor {draft} {recipeId} {visibility} bind:sourceUrl>
        {#if aiEnabled}
            <AiEditDialog recipe={draft} onApply={applyAiRecipe}/>
        {/if}
    </RecipeEditor>
{:else}
    <h1 class="page-title mb-5">{m["recipe.form.editTitle"]()}</h1>
    {#if failed}
        <ErrorState message={m["actions.loadRecipeError"]()} onRetry={() => loadRecipe(recipeId)}/>
    {:else}
        <div role="status" class="flex items-center justify-center gap-2 py-12 text-muted-foreground">
            <Spinner aria-hidden="true"/>{m.loading()}
        </div>
    {/if}
{/if}
