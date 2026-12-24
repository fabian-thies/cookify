<script lang="ts">
    import {m} from "$lib/paraglide/messages";
    import {getSimilarRecipes} from "$lib/functions/recipe.remote";
    import RecipeCarousel from "$lib/components/recipe/widgets/RecipeCarousel.svelte";
    import {Button} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";

    const {recipeId}: {recipeId: number} = $props();
    let request = $derived(Promise.resolve(getSimilarRecipes({recipeId})));
</script>

{#await request}
    <div role="status" class="flex items-center justify-center py-8">
        <Spinner aria-hidden="true"/>
        <span class="sr-only">{m.loading()}</span>
    </div>
{:then recipes}
    {#if recipes.length}
        <RecipeCarousel class="mt-8 sm:mt-10" title={m["recipe.common.similar"]()} {recipes}/>
    {/if}
{:catch}
    <div class="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-border/70 p-4">
        <p role="alert" class="text-sm text-muted-foreground">{m["recipe.view.similarError"]()}</p>
        <Button size="sm" class="min-h-11" variant="outline" onclick={() => request = getSimilarRecipes({recipeId}).run()}>
            {m["actions.retry"]()}
        </Button>
    </div>
{/await}
