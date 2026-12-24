<script lang="ts">
    import {tick, untrack, type Snippet} from "svelte";
    import {afterNavigate, replaceState} from "$app/navigation";
    import {page} from "$app/state";
    import {BookOpen, Loader2, Plus, SearchX, X} from "lucide-svelte";
    import SearchField from "$lib/components/SearchField.svelte";
    import {listSearch} from "$lib/list-position";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import {Button} from "$lib/components/ui/button";
    import {m} from "$lib/paraglide/messages";
    import {
        applyRecipeFilterParams, matchesCookTimeFilter, parseRecipeFilterParams,
        type RecipeFilterState, type RecipeListQuery
    } from "$lib/recipe-filters";
    import type {Recipe} from "$lib/server/db/recipe";
    import {canonicalizeTag, tagKey} from "$lib/tags";
    import RecipeCard from "./RecipeCard.svelte";
    import RecipeCardSkeleton from "./RecipeCardSkeleton.svelte";
    import RecipeFilters from "./RecipeFilters.svelte";

    type TagOption = { name: string; count: number };
    interface Props {
        recipes: Recipe[];
        availableTags?: TagOption[];
        initialTag?: string;
        userId: string;
        title?: string;
        showFilters?: boolean;
        syncUrl?: boolean;
        serverSearch?: boolean;
        loading?: boolean;
        failed?: boolean;
        onRetry?: () => void;
        hasMore?: boolean;
        loadingMore?: boolean;
        moreFailed?: boolean;
        onLoadMore?: () => Promise<void>;
        onQueryChange?: (query: RecipeListQuery) => void;
        emptyHref?: string;
        emptyLabel?: string;
        emptyMessage?: string;
        emptyHint?: string;
        avatar?: Snippet;
        actions?: Snippet;
    }

    let {
        recipes, availableTags, initialTag = "", userId, title,
        showFilters = true, syncUrl, serverSearch = false, loading = false, failed = false,
        onRetry, hasMore = false, loadingMore = false, moreFailed = false, onLoadMore, onQueryChange,
        emptyHref = "/recipe/create", emptyLabel = m["nav.create"](),
        emptyMessage = m["recipe.list.noRecipes"](), emptyHint, avatar, actions
    }: Props = $props();

    const sync = $derived(syncUrl ?? showFilters);
    let list = $state<HTMLDivElement>();
    let nextPage = $state<HTMLButtonElement | null>(null);
    let controls = $state<RecipeFilters>();
    let localInput = $state<HTMLInputElement>();

    function readFilters(url: URL): RecipeFilterState {
        return parseRecipeFilterParams(sync ? url.searchParams : new URLSearchParams(), {
            fallbackTag: initialTag, allowIngredientsOnly: serverSearch
        });
    }
    let filters = $state(untrack(() => readFilters(page.url)));
    let lastQuery = "";
    let routerReady = $state(false);

    afterNavigate(() => {
        // Shallow history updates leave page.url pointing to the initial query.
        if (sync) filters = readFilters(new URL(window.location.href));
        routerReady = true;
    });

    $effect(() => {
        // A pasted link can encode spaces as %20. Avoid rewriting the URL while
        // SvelteKit is still hydrating or when only the encoding differs.
        if (!sync || !routerReady) return;
        const url = new URL(window.location.href);
        const next = applyRecipeFilterParams(url, filters, {allowIngredientsOnly: serverSearch});
        if (next.searchParams.toString() !== url.searchParams.toString()) {
            replaceState(next, untrack(() => page.state));
        }
    });

    $effect(() => {
        // On Back the router restores the snapshot just before afterNavigate.
        // Wait for that snapshot so the very first request includes all loaded pages.
        if (!routerReady || !onQueryChange) return;
        const query: RecipeListQuery = {
            search: serverSearch ? filters.search.trim() : "",
            ingredientsOnly: serverSearch && !!filters.search.trim() && filters.ingredientsOnly,
            orderBy: filters.sort,
            difficulty: filters.difficulty,
            cookTime: filters.cookTime,
            tag: filters.tag,
            author: filters.author
        };
        const key = JSON.stringify(query);
        if (key === lastQuery) return;
        lastQuery = key;
        onQueryChange(query);
    });

    const tags = $derived.by(() => {
        const options = new Map<string, TagOption>();
        if (availableTags?.length) {
            for (const tag of availableTags) {
                const key = tagKey(tag.name);
                const existing = options.get(key);
                if (existing) existing.count += tag.count;
                else if (key) options.set(key, {...tag});
            }
        } else {
            for (const recipe of recipes) {
                const seen = new Set<string>();
                for (const name of recipe.tags ?? []) {
                    const key = tagKey(name);
                    if (!key || seen.has(key)) continue;
                    seen.add(key);
                    const existing = options.get(key);
                    if (existing) existing.count++;
                    else options.set(key, {name: canonicalizeTag(name), count: 1});
                }
            }
        }
        const selected = tagKey(filters.tag);
        if (selected && !options.has(selected)) options.set(selected, {name: filters.tag, count: 0});
        return [...options.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    });

    const term = $derived((showFilters ? filters.search : listSearch.value).trim().toLowerCase());
    const active = $derived(!!(term || filters.difficulty || filters.cookTime || filters.tag || filters.author));
    const visible = $derived.by(() => {
        if (serverSearch || (!showFilters && !term)) return recipes;
        const results = recipes.filter(recipe => {
            const tags = recipe.tags ?? [];
            return (!term || [recipe.title, recipe.description, ...tags].some(text => text?.toLowerCase().includes(term)))
                && (!filters.difficulty || recipe.difficulty === filters.difficulty)
                && matchesCookTimeFilter(recipe.cookingTime ?? 0, filters.cookTime)
                && (!filters.tag || tags.some(tag => tagKey(tag) === tagKey(filters.tag)))
                && (filters.author !== "user" || recipe.userId === userId);
        });
        if (onQueryChange || !showFilters) return results;
        return results.sort((a, b) =>
            (filters.sort === "cookTime" ? a.cookingTime - b.cookingTime : 0)
            || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            || b.id - a.id
        );
    });

    function reset() {
        if (!showFilters) {
            listSearch.value = "";
            localInput?.focus();
            return;
        }
        filters = {...filters, search: "", ingredientsOnly: false, difficulty: "", cookTime: "", tag: "", author: ""};
        controls?.focusSearch();
    }

    async function loadNextPage() {
        const start = visible.length;
        await onLoadMore?.();
        await tick();
        const target = visible.length > start ? list?.querySelectorAll("a")[start] : nextPage;
        target?.focus({preventScroll: true});
        target?.scrollIntoView({block: "nearest"});
    }
    const grid = "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4";
</script>

<div class="flex min-w-0 flex-col gap-4 sm:gap-5">
    {#if title || actions}
        <header class="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div class="flex min-w-0 items-center gap-3 sm:gap-4">
                {@render avatar?.()}
                <div class="min-w-0 space-y-1">
                    {#if title}<h1 class="page-title">{title}</h1>{/if}
                    <p role="status" aria-atomic="true" class="text-sm text-muted-foreground">
                        {#if loading}
                            {m.loading()}
                        {:else if !failed}
                            {hasMore ? m["recipe.list.resultsMore"]({count: visible.length}) : m["recipe.list.results"]({count: visible.length})}
                        {/if}
                    </p>
                </div>
            </div>
            {@render actions?.()}
        </header>
    {/if}

    {#if showFilters}
        <RecipeFilters bind:this={controls} bind:filters {tags} {serverSearch} {loading}/>
    {:else if recipes.length > 8 || listSearch.value}
        <div class="w-full max-w-xl">
            <SearchField bind:ref={localInput} bind:value={listSearch.value} maxLength={100}
                         label={m["recipe.list.searchPlaceholder"]()}/>
        </div>
    {/if}

    {#if failed}
        <ErrorState message={m["recipe.list.failed"]()} {onRetry}/>
    {:else if loading}
        <div class={grid} aria-hidden="true">
            {#each Array(8) as _}<RecipeCardSkeleton compact/>{/each}
        </div>
    {:else if visible.length === 0}
        <div class="flex flex-col items-center gap-3 rounded-xl border border-dashed px-5 py-10 text-center">
            {#if active}
                <SearchX class="size-7 text-muted-foreground" aria-hidden="true"/>
            {:else}
                <BookOpen class="size-7 text-muted-foreground" aria-hidden="true"/>
            {/if}
            <p class="font-medium">{active ? m["recipe.list.noMatches"]() : emptyMessage}</p>
            {#if active}
                <Button onclick={reset} variant="outline"><X class="size-4" aria-hidden="true"/>{showFilters ? m["recipe.list.clearFilters"]() : m["search.clear"]()}</Button>
            {:else}
                {#if emptyHint}<p class="max-w-md text-sm leading-relaxed text-muted-foreground">{emptyHint}</p>{/if}
                {#if emptyHref}
                    <Button href={emptyHref} class="mt-1">
                        {#if emptyHref === "/recipe/create"}<Plus class="size-4" aria-hidden="true"/>{/if}
                        {emptyLabel}
                    </Button>
                {/if}
            {/if}
        </div>
    {:else}
        <div class={grid} bind:this={list}>
            {#each visible as recipe (recipe.id)}
                <RecipeCard {...recipe} compact headingLevel={2}/>
            {/each}
        </div>
        {#if hasMore && onLoadMore}
            <div class="flex flex-col items-center gap-2 pt-2">
                {#if moreFailed}<p role="alert" class="text-sm text-destructive">{m["recipe.list.moreFailed"]()}</p>{/if}
                <Button bind:ref={nextPage} disabled={loadingMore} onclick={loadNextPage} variant="outline" class="min-h-11 min-w-40">
                    {#if loadingMore}
                        <Loader2 class="size-4 animate-spin" aria-hidden="true"/>
                        {m["recipe.list.loadingMore"]()}
                    {:else}
                        {moreFailed ? m["actions.retry"]() : m["recipe.list.loadMore"]()}
                    {/if}
                </Button>
            </div>
        {/if}
    {/if}
</div>
