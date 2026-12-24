<script lang="ts">
    import {page} from "$app/state";
    import {goto} from "$app/navigation";
    import CookMode from "$lib/components/recipe/view/CookMode.svelte";
    import {Button} from "$lib/components/ui/button";
    import {parseServings, servingsQuery} from "$lib/servings";
    import RecipeBody from "$lib/components/recipe/view/RecipeBody.svelte";
    import Overview from "$lib/components/recipe/view/Overview.svelte";
    import {getSharedRecipeDetails} from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import {Spinner} from "$lib/components/ui/spinner";

    const token = $derived(page.params.token!);
    const cooking = $derived(page.url.searchParams.get("cook") === "1");
    let recipe = $state<Awaited<ReturnType<typeof getSharedRecipeDetails>> | null>(null);
    let desiredServings = $state<number>();
    let failed = $state(false);

    async function loadSharedRecipe() {
        const requested = token;
        recipe = null;
        desiredServings = parseServings(page.url.searchParams.get("servings"));
        failed = false;
        try {
            const result = await getSharedRecipeDetails({token: requested, incrementView: true}).run();
            if (requested === token) recipe = result;
        } catch {
            if (requested === token) failed = true;
        }
    }

    $effect(() => {
        token;
        queueMicrotask(loadSharedRecipe);
    });
</script>

<svelte:head>
    <title>{recipe?.title ?? m["nav.recipes"]()} · Cookify</title>
</svelte:head>

{#if failed}
    <ErrorState message={m["recipe.view.share.unavailable"]()} onRetry={loadSharedRecipe}/>
    {#if cooking}
        <div class="mt-4 text-center"><Button href="/" variant="outline">{m["error.home"]()}</Button></div>
    {/if}
{:else if recipe}
    {#key recipe.id}
        {#if cooking}
            {@const back = `${recipe.sharePath}${servingsQuery(desiredServings)}`}
            <CookMode {recipe} bind:servings={desiredServings} exitCookMode={() => void goto(back, {replaceState: true})}/>
        {:else}
            <Overview {...recipe} recipeOwner={false} readonly cookServings={desiredServings}/>
            <RecipeBody {recipe} bind:desiredServings/>
        {/if}
    {/key}
{:else}
    <div role="status" class="flex items-center justify-center gap-2 py-12 text-muted-foreground">
        <Spinner aria-hidden="true"/>
        {m.loading()}
    </div>
{/if}
