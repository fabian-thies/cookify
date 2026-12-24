<script lang="ts">
    import {createListPosition} from "$lib/list-position";
    import type {PageProps} from "./$types";
    import RecipeList from "$lib/components/recipe/widgets/RecipeList.svelte";
    import {m} from "$lib/paraglide/messages";
    import {getFavoriteRecipes} from "$lib/functions/recipe.remote";
    import type {Recipe} from "$lib/server/db/recipe";
    import {DEFAULT_RECIPE_SORT, type RecipeListQuery, type RecipeSortOption} from "$lib/recipe-filters";

    const position = createListPosition();
    export const snapshot = position.snapshot;

    const {data}: PageProps = $props();

    let recipes = $state<Recipe[]>([]);
    let loading = $state(true);
    let failed = $state(false);
    const userId = $derived(data.user.id);

    let lastOrderBy: RecipeSortOption | "" = "";
    let requestVersion = 0;

    async function loadRecipes(orderBy: RecipeSortOption = DEFAULT_RECIPE_SORT) {
        const version = ++requestVersion;
        loading = true;
        failed = false;
        try {
            const result = await getFavoriteRecipes({orderBy}).run();
            if (version !== requestVersion) return;
            recipes = result as Recipe[];
        } catch {
            if (version !== requestVersion) return;
            failed = true;
        } finally {
            if (version === requestVersion) {
                loading = false;
                if (!failed) void position.resume();
            }
        }
    }

    function handleQueryChange(query: RecipeListQuery) {
        if (query.orderBy === lastOrderBy) return;
        lastOrderBy = query.orderBy;
        queueMicrotask(() => loadRecipes(query.orderBy));
    }

</script>

<svelte:head>
    <title>{m["routes.favorites.title"]()} · Cookify</title>
</svelte:head>

<RecipeList
    emptyHref="/recipe/search"
    emptyLabel={m["recipe.list.browse"]()}
    emptyMessage={m["routes.home.noFavorites"]()}
    emptyHint={m["recipe.list.emptyFavorites"]()}
    {userId}
    {recipes}
    title={m["routes.favorites.title"]()}
    {loading}
    {failed}
    onRetry={() => loadRecipes(lastOrderBy || DEFAULT_RECIPE_SORT)}
    onQueryChange={handleQueryChange}
/>
