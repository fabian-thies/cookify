<script lang="ts">
    import {createListPosition} from "$lib/list-position";
    import {onDestroy, onMount} from "svelte";
    import type {PageProps} from "./$types";
    import RecipeList from "$lib/components/recipe/widgets/RecipeList.svelte";
    import {m} from "$lib/paraglide/messages";
    import {getRecipes, searchRecipes} from "$lib/functions/recipe.remote";
    import {getAvailableTags} from "$lib/functions/tag.remote";
    import type {Recipe} from "$lib/server/db/recipe";
    import {
        DEFAULT_RECIPE_PAGE_SIZE,
        isCookTimeFilter,
        isDifficultyFilter,
        type RecipeListQuery
    } from "$lib/recipe-filters";

    const position = createListPosition();
    export const snapshot = position.snapshot;

    const {data}: PageProps = $props();

    let recipes = $state<Recipe[]>([]);
    let availableTags = $state<{ name: string; count: number }[]>([]);
    let loading = $state(true);
    let loadingMore = $state(false);
    let hasMore = $state(false);
    let failed = $state(false);
    const userId = $derived(data.user.id);

    onMount(() => {
        let active = true;
        queueMicrotask(() => {
            if (!active) return;
            getAvailableTags().run()
                .then((rows) => {
                    if (active) availableTags = rows;
                })
                .catch(() => {
                    // RecipeList falls back to deriving tags from loaded recipes.
                });
        });
        return () => {
            active = false;
        };
    });

    let activeQuery: RecipeListQuery;
    let moreFailed = $state(false);
    let requestVersion = 0;
    let timer: ReturnType<typeof setTimeout>;
    let nextOffset = 0;

    onDestroy(() => {
        clearTimeout(timer);
        requestVersion++;
    });

    function fetchRecipes(query: RecipeListQuery, offset: number, size: number) {
        const options = {
            offset,
            limit: size + 1,
            orderBy: query.orderBy,
            ...(isDifficultyFilter(query.difficulty) ? {difficulty: query.difficulty} : {}),
            ...(isCookTimeFilter(query.cookTime) ? {cookTime: query.cookTime} : {}),
            ...(query.tag.trim() ? {tag: query.tag.trim()} : {}),
            ...(query.author === "user" ? {author: "user" as const} : {})
        };
        return query.search
            ? searchRecipes({...options, query: query.search, ingredientsOnly: query.ingredientsOnly}).run()
            : getRecipes(options).run();
    }

    async function loadPage(version: number, offset = 0) {
        try {
            // On Back, rebuild the pages the reader had already loaded. Keep each
            // request within the API limit of 100, including the look-ahead row.
            const pageSize = DEFAULT_RECIPE_PAGE_SIZE;
            const requested = offset ? pageSize : Math.max(1, Math.ceil(position.count / pageSize)) * pageSize;
            const items: Recipe[] = [];
            do {
                const size = Math.min(requested - items.length, pageSize * 4);
                const result = await fetchRecipes(activeQuery, offset + items.length, size);
                if (version !== requestVersion) return;
                hasMore = result.length > size;
                items.push(...result.slice(0, size));
            } while (hasMore && items.length < requested);
            nextOffset = offset + items.length;
            if (offset) {
                const seen = new Set(recipes.map(recipe => recipe.id));
                recipes = [...recipes, ...items.filter(recipe => !seen.has(recipe.id))];
            } else {
                recipes = items;
            }
        } catch {
            if (version !== requestVersion) return;
            if (offset) moreFailed = true;
            else failed = true;
        } finally {
            if (version === requestVersion) {
                loading = false;
                loadingMore = false;
                if (!offset && !failed) void position.resume();
            }
        }
    }

    async function loadMore() {
        if (loading || loadingMore || !hasMore) return;
        loadingMore = true;
        moreFailed = false;
        await loadPage(requestVersion, nextOffset);
    }

    function handleQueryChange(query: RecipeListQuery) {
        const version = ++requestVersion;
        const typing = query.search && query.search !== activeQuery?.search;
        clearTimeout(timer);
        loading = true;
        loadingMore = false;
        failed = false;
        moreFailed = false;
        activeQuery = query;
        timer = setTimeout(() => loadPage(version), typing ? 250 : 0);
    }
</script>

<svelte:head>
    <title>{m["routes.home.title"]()} · Cookify</title>
</svelte:head>

<RecipeList
    {availableTags}
    {userId}
    {recipes}
    title={m["routes.home.title"]()}
    {loading}
    {hasMore}
    {loadingMore}
    {failed}
    {moreFailed}
    onRetry={() => handleQueryChange(activeQuery)}
    onLoadMore={loadMore}
    onQueryChange={handleQueryChange}
    serverSearch
/>
