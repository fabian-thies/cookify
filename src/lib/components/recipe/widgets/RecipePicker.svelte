<script lang="ts">
    import {onMount, tick, untrack} from "svelte";
    import {Check, Clock, Heart, Plus, SearchX} from "lucide-svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import RecipeImage from "$lib/components/recipe/widgets/RecipeImage.svelte";
    import {Button} from "$lib/components/ui/button";
    import SearchField from "$lib/components/SearchField.svelte";
    import {Spinner} from "$lib/components/ui/spinner";
    import {getFavoriteRecipes, getRecipes, getRecipesByUserId, searchRecipes} from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";
    import type {Recipe} from "$lib/server/db/recipe";

    const {userId, onSelect, onDrag, selection, pending}: {
        userId: string;
        onSelect: (recipe: Recipe) => void;
        selection?: Recipe[];
        pending?: ReadonlySet<number>;
        onDrag?: (recipe: Recipe | null) => void;
    } = $props();

    // Keep the list in place while changing collection membership.
    const initialSelection = untrack(() => selection?.slice() ?? []);
    const selectedIds = $derived(new Set(selection?.map(recipe => recipe.id)));

    const filters = [
        {key: "all", label: m["mealPlan.filter.all"]},
        {key: "mine", label: m["mealPlan.filter.mine"]},
        {key: "favorites", label: m["mealPlan.filter.favorites"]},
    ] as const;

    let filter = $state<(typeof filters)[number]["key"]>("all");
    let search = $state("");
    let own = $state<Recipe[]>([]);
    let favorites = $state<Recipe[]>([]);
    let recent = $state<Recipe[]>([]);
    let results = $state<Recipe[]>([]);
    let loading = $state(true);
    let loadFailed = $state(false);
    let searching = $state(false);
    let searchFailed = $state(false);
    let retry = $state(0);
    let input = $state<HTMLInputElement>();
    let list = $state<HTMLDivElement>();
    let more = $state(false);
    let moreFailed = $state(false);
    let hasMore = $state(false);
    let searchHasMore = $state(false);
    let version = 0;
    const batch = 48;

    export function focusSearch() {
        input?.focus();
    }

    async function load() {
        loading = true;
        loadFailed = false;
        try {
            [own, favorites, recent] = await Promise.all([
                getRecipesByUserId({userId}).run(),
                getFavoriteRecipes().run(),
                getRecipes({limit: batch + 1, orderBy: "recent"}).run()
            ]);
            hasMore = recent.length > batch;
            recent = recent.slice(0, batch);
        } catch {
            loadFailed = true;
        } finally {
            loading = false;
        }
    }

    onMount(() => { queueMicrotask(load); });

    $effect(() => {
        retry;
        version++;
        more = false;
        moreFailed = false;
        searchHasMore = false;
        const query = search.trim();
        results = [];
        searchFailed = false;
        if (filter !== "all" || !query) {
            searching = false;
            return;
        }
        searching = true;
        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                const matches = await searchRecipes({query, limit: batch + 1}).run();
                if (cancelled) return;
                searchHasMore = matches.length > batch;
                results = matches.slice(0, batch);
            } catch {
                if (!cancelled) searchFailed = true;
            } finally {
                if (!cancelled) searching = false;
            }
        }, 250);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    });

    async function loadMore() {
        if (more) return;
        const request = version;
        const query = search.trim();
        const start = recipes.length;
        more = true;
        moreFailed = false;
        try {
            const rows = query
                ? await searchRecipes({query, offset: results.length, limit: batch + 1}).run()
                : await getRecipes({offset: recent.length, limit: batch + 1, orderBy: "recent"}).run();
            if (request !== version) return;
            if (query) {
                results = [...results, ...rows.slice(0, batch)];
                searchHasMore = rows.length > batch;
            } else {
                recent = [...recent, ...rows.slice(0, batch)];
                hasMore = rows.length > batch;
            }
            await tick();
            list?.querySelectorAll<HTMLButtonElement>("[data-recipe]")[start]?.focus();
        } catch {
            if (request === version) moreFailed = true;
        } finally {
            if (request === version) more = false;
        }
    }

    const favoriteIds = $derived(new Set(favorites.map(recipe => recipe.id)));
    const all = $derived([...new Map([...initialSelection, ...favorites, ...own, ...recent].map(recipe => [recipe.id, recipe])).values()]);
    const recipes = $derived.by(() => {
        const source = filter === "mine" ? own : filter === "favorites" ? favorites : all;
        const term = search.trim().toLowerCase();
        if (!term) return source;
        const matches = source.filter(recipe => recipe.title.toLowerCase().includes(term)
            || recipe.tags.some(tag => tag.toLowerCase().includes(term)));
        if (filter !== "all") return matches;
        return [...new Map([...matches, ...results].map(recipe => [recipe.id, recipe])).values()];
    });
</script>

<div class="flex min-h-0 min-w-0 flex-col gap-3">
    <SearchField bind:ref={input} bind:value={search} maxLength={100} label={m["mealPlan.searchPlaceholder"]()}/>
    <div class="grid grid-cols-3 gap-1 rounded-xl border bg-background/60 p-1" role="group" aria-label={m["recipe.list.filter"]()}>
        {#each filters as {key, label}}
            <button type="button" aria-pressed={filter === key}
                class="min-h-11 rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onclick={() => filter = key}
            >
                {label()}
            </button>
        {/each}
    </div>
    <div bind:this={list} class="scrollbar-thin min-h-24 space-y-1 overflow-y-auto overscroll-contain p-1 {onDrag ? 'max-h-[max(12rem,calc(100dvh-22rem))]' : 'max-h-[min(55dvh,28rem)]'}">
        {#if loading}
            <div class="flex justify-center py-10"><Spinner aria-label={m.loading()}/></div>
        {:else if loadFailed}
            <ErrorState message={m["mealPlan.error.recipes"]()} onRetry={load}/>
        {:else}
            {#each recipes as recipe (recipe.id)}
                <button
                    class="flex min-h-14 w-full items-center gap-2.5 rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-accent active:bg-accent aria-pressed:bg-primary/10 {onDrag ? 'cursor-grab active:cursor-grabbing' : ''}"
                    type="button"
                    data-recipe={recipe.id}
                    aria-pressed={selection ? selectedIds.has(recipe.id) : undefined}
                    aria-busy={pending?.has(recipe.id)}
                    aria-disabled={pending?.has(recipe.id)}
                    draggable={!!onDrag}
                    onclick={event => {
                        if (pending?.has(recipe.id)) return;
                        event.currentTarget.focus({preventScroll: true});
                        onSelect(recipe);
                    }}
                    ondragstart={event => {
                        if (!event.dataTransfer || !onDrag) return;
                        event.dataTransfer.setData("text/plain", String(recipe.id));
                        event.dataTransfer.effectAllowed = "copy";
                        onDrag(recipe);
                    }}
                    ondragend={() => onDrag?.(null)}
                >
                    <span class="pointer-events-none size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                        <RecipeImage image={recipe.image}/>
                    </span>
                    <span class="min-w-0 flex-1">
                        <span class="block text-sm font-medium wrap-anywhere">{recipe.title}</span>
                        <span class="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock class="size-3.5" aria-hidden="true"/>
                            {m["recipe.common.duration"]({count: recipe.cookingTime})}
                            {#if favoriteIds.has(recipe.id)}
                                <Heart class="ml-1 size-3.5 shrink-0 text-primary" fill="currentColor" aria-hidden="true"/>
                            {/if}
                        </span>
                    </span>
                    {#if pending?.has(recipe.id)}
                        <Spinner aria-label={m.loading()}/>
                    {:else if selectedIds.has(recipe.id)}
                        <Check class="size-5 shrink-0 text-primary" aria-hidden="true"/>
                    {:else}
                        <Plus class="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>
                    {/if}
                </button>
            {/each}
            {#if searching}
                <div class="flex justify-center py-4"><Spinner aria-label={m.loading()}/></div>
            {:else if searchFailed}
                <ErrorState message={m["mealPlan.error.recipes"]()} onRetry={() => retry++}/>
            {:else if filter === "all" && (search.trim() ? searchHasMore : hasMore)}
                {#if moreFailed}<p role="alert" class="text-sm text-destructive">{m["recipe.list.moreFailed"]()}</p>{/if}
                <Button variant="outline" class="w-full" disabled={more} onclick={loadMore}>
                    {more ? m["recipe.list.loadingMore"]() : moreFailed ? m["actions.retry"]() : m["recipe.list.loadMore"]()}
                </Button>
            {:else if recipes.length === 0}
                <div role="status" class="flex flex-col items-center gap-3 py-5 text-center text-sm text-muted-foreground">
                    <SearchX class="size-5" aria-hidden="true"/>
                    {m["mealPlan.noRecipes"]()}
                    {#if !search.trim() && filter !== "all"}
                        <Button variant="outline" onclick={() => filter = "all"}>{m["mealPlan.filter.all"]()}</Button>
                    {:else if !search.trim()}
                        <Button href="/recipe/create" variant="outline"><Plus/>{m["nav.create"]()}</Button>
                    {/if}
                </div>
            {/if}
        {/if}
    </div>
</div>
