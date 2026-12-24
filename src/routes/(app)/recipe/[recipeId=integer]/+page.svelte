<script lang="ts">
    import {onMount} from "svelte";
    import {page} from "$app/state";
    import {toast} from "svelte-sonner";
    import RecipeNote from "$lib/components/recipe/view/RecipeNote.svelte";
    import RecipeBody from "$lib/components/recipe/view/RecipeBody.svelte";
    import SimilarRecipes from "$lib/components/recipe/view/SimilarRecipes.svelte";
    import Overview from "$lib/components/recipe/view/Overview.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import {Spinner} from "$lib/components/ui/spinner";
    import {m} from "$lib/paraglide/messages";
    import type {PageProps} from "./$types";
    import {getRecipeDetails} from "$lib/functions/recipe.remote";
    import {getOfflineRecipe, removeOfflineRecipe, saveOfflineRecipe} from "$lib/offline-recipes";
    import {parseServings} from "$lib/servings";

    const {data}: PageProps = $props();

    const recipeId = $derived(Number(page.params.recipeId));
    let recipe = $state<Awaited<ReturnType<typeof getRecipeDetails>> | null>(null);
    let failed = $state(false);
    let offlineReady = $state(false);
    let savedOffline = $state(false);
    let desiredServings = $state<number>();

    onMount(() => {
        if (import.meta.env.PROD && "serviceWorker" in navigator) {
            void navigator.serviceWorker.ready.then(() => offlineReady = true);
            const syncOfflineState = () => savedOffline = !!getOfflineRecipe(recipeId, data.user.id);
            window.addEventListener("storage", syncOfflineState);
            return () => window.removeEventListener("storage", syncOfflineState);
        }
    });

    async function loadRecipe() {
        const id = recipeId;
        recipe = null;
        failed = false;

        try {
            const result = await getRecipeDetails({recipeId: id, incrementView: true}).run();
            if (id !== recipeId) return;
            recipe = result;
            savedOffline = !!getOfflineRecipe(id, data.user.id);
            if (savedOffline) {
                try {
                    saveOfflineRecipe(result, data.user.id);
                } catch {
                    // Keep the existing offline copy if refreshing storage fails.
                }
            }
        } catch (error) {
            if (id !== recipeId) return;
            if (error instanceof TypeError && getOfflineRecipe(id, data.user.id)) {
                location.replace(`/offline?recipe=${id}${desiredServings ? `&servings=${desiredServings}` : ''}`);
                return;
            }
            failed = true;
        }
    }

    function toggleOfflineRecipe() {
        if (!recipe) return;
        try {
            if (savedOffline) {
                removeOfflineRecipe(recipe.id, data.user.id);
                toast.success(m["offline.removed"]());
            } else {
                saveOfflineRecipe(recipe, data.user.id);
                toast.success(m["offline.saved"]());
            }
            savedOffline = !savedOffline;
        } catch {
            toast.error(savedOffline ? m["offline.removeError"]() : m["offline.saveError"]());
        }
    }

    function onDeleted() {
        // Unmount the recipe and its note guard before leaving the deleted recipe.
        recipe = null;
        if (!savedOffline) return;
        try {
            removeOfflineRecipe(recipeId, data.user.id);
        } catch {
            toast.error(m["offline.removeError"]());
        }
    }

    $effect(() => {
        recipeId;
        queueMicrotask(loadRecipe);
    });
    $effect(() => {
        recipeId;
        desiredServings = parseServings(page.url.searchParams.get("servings"));
    });
</script>

<svelte:head>
    <title>{recipe?.title ?? m["nav.recipes"]()} · Cookify</title>
</svelte:head>

{#if failed}
    <ErrorState message={m["actions.loadRecipeError"]()} onRetry={loadRecipe}/>
{:else if recipe}
    {#key recipe.id}
        <Overview
            {...recipe}
            recipeOwner={data.user.id === recipe.userId}
            cookServings={desiredServings}
            aiEnabled={!!data.ai?.configured && !!data.ai?.enabled}
            {offlineReady}
            {savedOffline}
            onToggleOffline={toggleOfflineRecipe}
            {onDeleted}
        />
        <RecipeBody {recipe} bind:desiredServings>
            <RecipeNote recipeId={recipe.id}/>
        </RecipeBody>
        <SimilarRecipes recipeId={recipe.id}/>
    {/key}
{:else}
    <div role="status" class="flex items-center justify-center gap-2 py-12 text-muted-foreground">
        <Spinner aria-hidden="true"/>
        {m.loading()}
    </div>
{/if}
