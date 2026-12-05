<script lang="ts">
    import SelectComponent from "$lib/components/ui/select/SelectComponent.svelte";
    import RecipeCard from "$lib/components/recipe/widgets/RecipeCard.svelte";
    import RecipeCardSkeleton from "$lib/components/recipe/widgets/RecipeCardSkeleton.svelte";
    import type {Recipe} from "$lib/server/db/recipe";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import {m} from "$lib/paraglide/messages";
    import {difficultySelectOptions} from "$lib/types/recipe";
    import type {Snippet} from "svelte";
    import {onMount, untrack} from "svelte";
    import {afterNavigate, replaceState} from "$app/navigation";
    import {page} from "$app/state";
    import * as Popover from "$lib/components/ui/popover";
    import {Badge} from "$lib/components/ui/badge";
    import {Check, Filter, Loader2, Plus, Search, SearchX, SlidersHorizontal, X} from "lucide-svelte";
    import {searchRecipes} from "$lib/functions/recipe.remote";
    import {canonicalizeTag, tagKey} from "$lib/tags";
    import {
        applyRecipeFilterParams,
        DEFAULT_RECIPE_SORT,
        matchesCookTimeFilter,
        parseRecipeFilterParams,
        type RecipeListQuery,
        type RecipeSortOption
    } from "$lib/recipe-filters";

    type TagOption = { name: string; count: number };

    type Props = {
        recipes: Recipe[];
        availableTags?: TagOption[];
        initialTag?: string;
        userId: string;
        title?: string;
        showFilters?: boolean;
        syncUrl?: boolean;
        serverSearch?: boolean;
        loading?: boolean;
        hasMore?: boolean;
        loadingMore?: boolean;
        onLoadMore?: () => void;
        onQueryChange?: (query: RecipeListQuery) => void;
        emptyHref?: string;
        emptyLabel?: string;
        actions? : Snippet;
    };

    const cookTimeSelectOptions = [
        {value: "", label: m["recipe.list.cookTime.options.any"]()},
        {value: "0-15", label: m["recipe.list.cookTime.options.upTo15"]()},
        {value: "15-30", label: m["recipe.list.cookTime.options.from15To30"]()},
        {value: "30-60", label: m["recipe.list.cookTime.options.from30To60"]()},
        {value: "60+", label: m["recipe.list.cookTime.options.over60"]()}
    ];
    const authorSelectOptions = [
        {value: "all", label: m["recipe.list.author.options.all"]()},
        {value: "user", label: m["recipe.list.author.options.user"]()}
    ];
    const sortSelectOptions = [
        {value: "recent", label: m["recipe.list.sort.options.recent"]()},
        {value: "rating", label: m["recipe.list.sort.options.rating"]()},
        {value: "cookTime", label: m["recipe.list.sort.options.cookTime"]()},
        {value: "lastCooked", label: m["recipe.list.sort.options.lastCooked"]()}
    ];

    let {
        userId,
        recipes,
        availableTags: serverAvailableTags,
        initialTag = "",
        title,
        showFilters = true,
        syncUrl,
        serverSearch = false,
        loading = false,
        hasMore = false,
        loadingMore = false,
        onLoadMore,
        onQueryChange,
        emptyHref = "/recipe/create",
        emptyLabel = m["nav.create"](),
        actions
    }: Props = $props();

    const shouldSyncUrl = $derived(syncUrl ?? showFilters);

    const initialFilters = untrack(() =>
        (syncUrl ?? showFilters)
            ? parseRecipeFilterParams(page.url.searchParams, {fallbackTag: initialTag, allowIngredientsOnly: serverSearch})
            : {search: "", ingredientsOnly: false, difficulty: "", cookTime: "", tag: initialTag, author: "", sort: DEFAULT_RECIPE_SORT}
    );

    let search = $state(initialFilters.search);
    let ingredientsOnly = $state(initialFilters.ingredientsOnly);
    let remoteRecipes = $state<Recipe[] | null>(null);
    let searching = $state(false);
    let selectedDifficulty = $state(initialFilters.difficulty);
    let selectedCookTime = $state(initialFilters.cookTime);
    let selectedTag = $state(initialFilters.tag);
    let author = $state(initialFilters.author);
    let selectedSort = $state<RecipeSortOption>(initialFilters.sort);
    let tagSearch = $state("");
    let filterPopoverOpen = $state(false);
    let mounted = $state(false);
    let lastNotifiedQueryKey = "";

    onMount(() => {
        let active = true;
        queueMicrotask(() => {
            if (active) mounted = true;
        });
        return () => {
            active = false;
        };
    });

    afterNavigate(({to}) => {
        if (!shouldSyncUrl || !to) return;
        const next = parseRecipeFilterParams(to.url.searchParams, {
            fallbackTag: initialTag,
            allowIngredientsOnly: serverSearch
        });
        if (search.trim() !== next.search.trim()) {
            search = next.search;
        }
        ingredientsOnly = next.ingredientsOnly;
        selectedDifficulty = next.difficulty;
        selectedCookTime = next.cookTime;
        selectedTag = next.tag;
        author = next.author;
        selectedSort = next.sort;
    });

    $effect(() => {
        if (!mounted || !shouldSyncUrl) return;
        const nextUrl = applyRecipeFilterParams(
            untrack(() => page.url),
            {
                search,
                ingredientsOnly,
                difficulty: selectedDifficulty,
                cookTime: selectedCookTime,
                tag: selectedTag,
                author,
                sort: selectedSort
            },
            {allowIngredientsOnly: serverSearch}
        );
        if (nextUrl.search !== untrack(() => page.url.search)) {
            replaceState(nextUrl, untrack(() => page.state));
        }
    });

    $effect(() => {
        if (!onQueryChange) return;
        const query: RecipeListQuery = {
            orderBy: selectedSort,
            difficulty: selectedDifficulty,
            cookTime: selectedCookTime,
            tag: selectedTag,
            author: author === "user" ? "user" : ""
        };
        const key = JSON.stringify(query);
        if (key === lastNotifiedQueryKey) return;
        lastNotifiedQueryKey = key;
        onQueryChange(query);
    });

    $effect(() => {
        if (!filterPopoverOpen) {
            tagSearch = "";
        }
    });

    $effect(() => {
        if (!serverSearch) {
            return;
        }

        const term = search.trim();
        const byIngredient = ingredientsOnly;
        const orderBy = selectedSort;
        if (!term) {
            remoteRecipes = null;
            searching = false;
            return;
        }

        let cancelled = false;
        searching = true;
        remoteRecipes = null;

        const timer = setTimeout(async () => {
            try {
                const result = await searchRecipes({query: term.slice(0, 100), ingredientsOnly: byIngredient, orderBy}).run();
                if (!cancelled) {
                    remoteRecipes = result as Recipe[];
                }
            } catch {
                if (!cancelled) {
                    remoteRecipes = [];
                }
            } finally {
                if (!cancelled) {
                    searching = false;
                }
            }
        }, 250);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    });

    const activeFilterCount = $derived.by(() => {
        let count = 0;
        if (selectedDifficulty) count++;
        if (selectedCookTime) count++;
        if (selectedTag) count++;
        if (author && author !== "all") count++;
        return count;
    });

    const availableTagOptions = $derived.by((): TagOption[] => {
        const byKey = new Map<string, TagOption>();

        if (serverAvailableTags && serverAvailableTags.length > 0) {
            for (const item of serverAvailableTags) {
                const key = tagKey(item.name);
                if (!key) continue;
                const existing = byKey.get(key);
                if (existing) {
                    existing.count += item.count;
                } else {
                    byKey.set(key, {name: item.name, count: item.count});
                }
            }
        } else {
            const recipeIdsByKey = new Map<string, Set<number>>();
            const variantsByKey = new Map<string, string[]>();
            for (const recipe of recipes) {
                for (const raw of recipe.tags ?? []) {
                    const key = tagKey(raw);
                    if (!key) continue;
                    let ids = recipeIdsByKey.get(key);
                    if (!ids) {
                        ids = new Set();
                        recipeIdsByKey.set(key, ids);
                    }
                    ids.add(recipe.id);
                    let variants = variantsByKey.get(key);
                    if (!variants) {
                        variants = [];
                        variantsByKey.set(key, variants);
                    }
                    if (!variants.includes(raw)) {
                        variants.push(raw);
                    }
                }
            }
            for (const [key, ids] of recipeIdsByKey) {
                const variants = variantsByKey.get(key) ?? [];
                const upper = variants.find((v) => {
                    const first = v.charAt(0);
                    return first !== first.toLocaleLowerCase() && first === first.toLocaleUpperCase();
                });
                const name = canonicalizeTag(upper ?? variants[0] ?? key);
                byKey.set(key, {name, count: ids.size});
            }
        }

        if (selectedTag) {
            const selectedKey = tagKey(selectedTag);
            if (selectedKey && !byKey.has(selectedKey)) {
                byKey.set(selectedKey, {name: selectedTag, count: 0});
            }
        }

        return Array.from(byKey.values()).sort(
            (a, b) => (b.count - a.count) || a.name.localeCompare(b.name)
        );
    });

    const filteredTagOptions = $derived.by(() => {
        const query = tagKey(tagSearch);
        if (!query) return availableTagOptions;
        return availableTagOptions.filter((tag) => tagKey(tag.name).includes(query));
    });

    const selectedTagDisplay = $derived.by(() => {
        if (!selectedTag) return "";
        const selectedKey = tagKey(selectedTag);
        return availableTagOptions.find((tag) => tagKey(tag.name) === selectedKey)?.name ?? selectedTag;
    });

    let filterActive = $derived(!!search || !!selectedDifficulty || !!selectedCookTime || !!selectedTag || (!!author && author !== "all"));

    const isServerSearching = $derived(serverSearch && !!search.trim());
    const visibleRecipes = $derived(isServerSearching ? (remoteRecipes ?? []) : recipes);

    const filteredRecipes = $derived.by(() => {
        const filtered = visibleRecipes.filter(recipe => {
            const term = search.trim().toLowerCase();
            const recipeTags = recipe.tags ?? [];
            const matchesSearch =
                serverSearch ||
                !term ||
                recipe.title.toLowerCase().includes(term) ||
                (recipe.description ?? "").toLowerCase().includes(term) ||
                recipeTags.some(tag => tag.toLowerCase().includes(term));

            const matchesDifficulty =
                !selectedDifficulty || String(recipe.difficulty) === selectedDifficulty;

            const cookTime = Number(recipe.cookingTime ?? 0);
            const matchesCookTime = matchesCookTimeFilter(cookTime, selectedCookTime);

            const matchesTags = !selectedTag || recipeTags.some(tag => tagKey(tag) === tagKey(selectedTag));

            const matchesAuthor =
                !author ||
                author === "all" ||
                (author === "user" && recipe.userId === userId);

            return matchesSearch && matchesDifficulty && matchesCookTime && matchesTags && matchesAuthor;
        });

        if (onQueryChange || isServerSearching) {
            return filtered;
        }

        if (selectedSort === "cookTime") {
            return [...filtered].sort((a, b) =>
                (a.cookingTime - b.cookingTime) ||
                (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) ||
                (b.id - a.id)
            );
        }

        if (selectedSort === "recent") {
            return [...filtered].sort((a, b) =>
                (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) ||
                (b.id - a.id)
            );
        }

        return filtered;
    });

    const clearFilters = () => {
        search = "";
        ingredientsOnly = false;
        selectedDifficulty = "";
        selectedCookTime = "";
        selectedTag = "";
        author = "";
    };
</script>

{#snippet cardSkeleton()}
    <RecipeCardSkeleton/>
{/snippet}

<div class="mt-2 flex flex-col gap-5">
    {#if title || actions}
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div class="space-y-1">
                {#if title}
                    <h1 class="page-title">{title}</h1>
                {/if}
                {#if !loading && !(searching && remoteRecipes === null)}
                    <p role="status" aria-live="polite" aria-atomic="true" class="text-sm text-muted-foreground">
                        {hasMore && !isServerSearching
                            ? m["recipe.list.resultsMore"]({count: filteredRecipes.length})
                            : m["recipe.list.results"]({count: filteredRecipes.length})}
                    </p>
                {/if}
            </div>

            {#if actions}
                <div class="flex items-center gap-2">
                    {@render actions?.()}
                </div>
            {/if}
        </div>
    {/if}

    {#if showFilters}
        <div class="flex flex-col gap-3">
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div class="flex h-11 flex-1 items-center gap-1 rounded-lg border border-input bg-background pl-3 pr-1.5 transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/20">
                    <Search class="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>
                    <input
                        aria-label={(ingredientsOnly ? m["recipe.list.ingredientSearchLabel"]() : m["recipe.list.searchPlaceholder"]())}
                        bind:value={search}
                        class="h-full min-w-0 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground/70 md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
                        placeholder={ingredientsOnly ? m["recipe.list.ingredientSearchPlaceholder"]() : m["recipe.list.searchPlaceholder"]()}
                        type="search"
                    />
                    {#if searching}
                        <Loader2 class="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true"/>
                    {/if}
                    {#if search}
                        <button
                            aria-label={m["search.clear"]()}
                            class="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-accent hover:text-foreground"
                            onclick={() => search = ""}
                            type="button"
                        >
                            <X class="size-4"/>
                        </button>
                    {/if}
                    {#if serverSearch}
                        <div
                            class="flex h-8 shrink-0 items-center rounded-md bg-muted/70 p-0.5"
                            role="group"
                            aria-label={m["recipe.list.searchModeLabel"]()}
                        >
                            <button
                                type="button"
                                aria-pressed={!ingredientsOnly}
                                class="flex h-7 items-center rounded-[5px] px-2 text-xs font-medium transition-colors sm:px-2.5 {!ingredientsOnly ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}"
                                onclick={() => ingredientsOnly = false}
                            >
                                {m["nav.recipes"]()}
                            </button>
                            <button
                                type="button"
                                aria-pressed={ingredientsOnly}
                                class="flex h-7 items-center rounded-[5px] px-2 text-xs font-medium transition-colors sm:px-2.5 {ingredientsOnly ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}"
                                onclick={() => ingredientsOnly = true}
                            >
                                {m["recipe.common.ingredients"]()}
                            </button>
                        </div>
                    {/if}
                </div>

                <div class="flex items-center gap-2">
                    <SelectComponent
                        options={sortSelectOptions}
                        placeholder={m["recipe.list.sortPlaceholder"]()}
                        groupLabel={m["recipe.list.sortGroupLabel"]()}
                        name="sort"
                        class="!h-11 flex-1 sm:w-48 sm:flex-none"
                        bind:value={selectedSort}
                    />

                    <Popover.Root bind:open={filterPopoverOpen}>
                    <Popover.Trigger aria-label={m["recipe.list.filter"]()} class={buttonVariants({ variant: "outline" }) + " h-11 gap-2 px-3"}>
                        <SlidersHorizontal class="size-4"/>
                        <span class="hidden sm:inline">{m["recipe.list.filter"]()}</span>
                        {#if activeFilterCount > 0}
                            <span class="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                                {activeFilterCount}
                            </span>
                        {/if}
                    </Popover.Trigger>
                    <Popover.Content class="scrollbar-thin max-h-[70dvh] w-[calc(100vw-2rem)] overflow-y-auto border-border/70 bg-popover shadow-xl sm:w-80" align="end">
                        <div class="flex flex-col gap-4">
                            <div class="flex items-center justify-between">
                                <h4 class="flex items-center gap-2 text-sm font-semibold">
                                    <Filter class="size-4 text-primary"/>
                                    {m["recipe.list.filterTitle"]()}
                                </h4>
                                {#if filterActive}
                                    <button class="min-h-11 px-2 text-sm text-muted-foreground transition hover:text-foreground" onclick={clearFilters} type="button">
                                        {m["recipe.list.clearAll"]()}
                                    </button>
                                {/if}
                            </div>

                            <div class="space-y-1.5">
                                <p class="text-xs font-medium text-muted-foreground">{m["recipe.list.groupLabel"]()}</p>
                                <SelectComponent
                                    options={difficultySelectOptions}
                                    placeholder={m["recipe.list.difficultyPlaceholder"]()}
                                    groupLabel={m["recipe.list.groupLabel"]()}
                                    name="category"
                                    class="w-full"
                                    bind:value={selectedDifficulty}
                                />
                            </div>

                            <div class="space-y-1.5">
                                <p class="text-xs font-medium text-muted-foreground">{m["recipe.list.cookTimeGroupLabel"]()}</p>
                                <SelectComponent
                                    options={cookTimeSelectOptions}
                                    placeholder={m["recipe.list.cookTimePlaceholder"]()}
                                    groupLabel={m["recipe.list.cookTimeGroupLabel"]()}
                                    name="cookTime"
                                    class="w-full"
                                    bind:value={selectedCookTime}
                                />
                            </div>

                            <div class="space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <p class="text-xs font-medium text-muted-foreground">{m["recipe.list.tagsGroupLabel"]()}</p>
                                    {#if selectedTag}
                                        <button
                                            type="button"
                                            class="text-xs text-muted-foreground transition hover:text-foreground"
                                            onclick={() => selectedTag = ""}
                                        >
                                            {m["recipe.list.tagsAll"]()}
                                        </button>
                                    {/if}
                                </div>
                                {#if availableTagOptions.length === 0}
                                    <p class="rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground dark:bg-input/20">
                                        {m["recipe.list.tagsEmpty"]()}
                                    </p>
                                {:else}
                                    <div class="overflow-hidden rounded-lg border border-border bg-background transition-[color,box-shadow] has-[input:focus]:border-ring has-[input:focus]:ring-[3px] has-[input:focus]:ring-ring/40 dark:bg-input/20">
                                        {#if availableTagOptions.length > 6}
                                            <div class="flex h-9 items-center gap-2 border-b border-border px-2.5">
                                                <Search class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/>
                                                <input
                                                    type="search"
                                                    bind:value={tagSearch}
                                                    placeholder={m["recipe.list.tagsSearchPlaceholder"]()}
                                                    aria-label={m["recipe.list.tagsSearchPlaceholder"]()}
                                                    class="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70 md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
                                                />
                                                {#if tagSearch}
                                                    <button
                                                        type="button"
                                                        aria-label={m["search.clear"]()}
                                                        class="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                                                        onclick={() => tagSearch = ""}
                                                    >
                                                        <X class="size-3.5"/>
                                                    </button>
                                                {/if}
                                            </div>
                                        {/if}
                                        <div class="scrollbar-thin max-h-48 overflow-y-auto p-1" role="listbox" aria-label={m["recipe.list.tagsGroupLabel"]()}>
                                            {#if filteredTagOptions.length === 0}
                                                <p class="px-2 py-3 text-center text-xs text-muted-foreground">{m["recipe.list.tagsEmpty"]()}</p>
                                            {:else}
                                                {#each filteredTagOptions as tag (tag.name)}
                                                    {@const isSelected = !!selectedTag && tagKey(selectedTag) === tagKey(tag.name)}
                                                    <button
                                                        type="button"
                                                        role="option"
                                                        aria-selected={isSelected}
                                                        class="flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60 md:min-h-8 {isSelected ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-accent/60'}"
                                                        onclick={() => {
                                                            selectedTag = isSelected ? "" : tag.name;
                                                        }}
                                                    >
                                                        <span class="min-w-0 truncate">{tag.name}</span>
                                                        <span class="flex shrink-0 items-center gap-1.5">
                                                            {#if isSelected}
                                                                <Check class="size-3.5 text-primary" aria-hidden="true"/>
                                                            {/if}
                                                            {#if tag.count > 0}
                                                                <span class="rounded-full px-1.5 py-0.5 text-[11px] tabular-nums {isSelected ? 'bg-foreground/10 text-accent-foreground' : 'bg-muted/80 text-muted-foreground'}">{tag.count}</span>
                                                            {/if}
                                                        </span>
                                                    </button>
                                                {/each}
                                            {/if}
                                        </div>
                                    </div>
                                {/if}
                            </div>

                            <div class="space-y-1.5">
                                <p class="text-xs font-medium text-muted-foreground">{m["recipe.list.authorGroupLabel"]()}</p>
                                <SelectComponent
                                    options={authorSelectOptions}
                                    placeholder={m["recipe.list.authorPlaceholder"]()}
                                    groupLabel={m["recipe.list.authorGroupLabel"]()}
                                    name="author"
                                    class="w-full"
                                    bind:value={author}
                                />
                            </div>
                        </div>
                    </Popover.Content>
                </Popover.Root>
                </div>
            </div>

            {#if serverSearch && ingredientsOnly}
                <p class="text-xs text-muted-foreground">{m["recipe.list.ingredientSearchHint"]()}</p>
            {/if}

            {#if filterActive}
                <div class="flex flex-wrap items-center gap-1.5">
                    {#if selectedDifficulty}
                        <Badge class="gap-1 py-1 pl-2.5 pr-1.5" variant="secondary">
                            {difficultySelectOptions.find(d => d.value === selectedDifficulty)?.label}
                            <button aria-label={m["recipe.list.clearFilters"]()} class="-mr-0.5 inline-flex size-8 items-center justify-center rounded-full transition hover:bg-background/60" onclick={() => selectedDifficulty = ""} type="button">
                                <X class="size-3"/>
                            </button>
                        </Badge>
                    {/if}
                    {#if selectedCookTime}
                        <Badge class="gap-1 py-1 pl-2.5 pr-1.5" variant="secondary">
                            {cookTimeSelectOptions.find(c => c.value === selectedCookTime)?.label}
                            <button aria-label={m["recipe.list.clearFilters"]()} class="-mr-0.5 inline-flex size-8 items-center justify-center rounded-full transition hover:bg-background/60" onclick={() => selectedCookTime = ""} type="button">
                                <X class="size-3"/>
                            </button>
                        </Badge>
                    {/if}
                    {#if selectedTag}
                        <Badge class="gap-1 py-1 pl-2.5 pr-1.5" variant="secondary">
                            {selectedTagDisplay}
                            <button aria-label={m["recipe.list.clearFilters"]()} class="-mr-0.5 inline-flex size-8 items-center justify-center rounded-full transition hover:bg-background/60" onclick={() => selectedTag = ""} type="button">
                                <X class="size-3"/>
                            </button>
                        </Badge>
                    {/if}
                    {#if author && author !== "all"}
                        <Badge class="gap-1 py-1 pl-2.5 pr-1.5" variant="secondary">
                            {authorSelectOptions.find(a => a.value === author)?.label}
                            <button aria-label={m["recipe.list.clearFilters"]()} class="-mr-0.5 inline-flex size-8 items-center justify-center rounded-full transition hover:bg-background/60" onclick={() => author = ""} type="button">
                                <X class="size-3"/>
                            </button>
                        </Badge>
                    {/if}
                    <Button class="px-2 text-sm text-muted-foreground" onclick={clearFilters} size="sm" variant="ghost">
                        {m["recipe.list.clearAll"]()}
                    </Button>
                </div>
            {/if}
        </div>
    {/if}

    {#if loading || (searching && remoteRecipes === null)}
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {#each Array(8) as _}
                {@render cardSkeleton()}
            {/each}
        </div>
    {:else if filteredRecipes.length === 0}
        <div class="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/70 px-6 py-16 text-center">
            <div class="flex size-12 items-center justify-center rounded-full bg-muted">
                <SearchX class="size-5 text-muted-foreground"/>
            </div>
            <p class="font-medium">{m["recipe.list.noRecipes"]()}</p>
            {#if filterActive}
                <Button onclick={clearFilters} size="sm" variant="outline">
                    <X class="size-4"/>
                    {m["recipe.list.clearFilters"]()}
                </Button>
            {:else if recipes.length === 0}
                <Button href={emptyHref} size="sm">
                    {#if emptyHref === "/recipe/create"}<Plus class="size-4"/>{:else}<Search class="size-4"/>{/if}
                    {emptyLabel}
                </Button>
            {/if}
        </div>
    {:else}
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {#each filteredRecipes as recipe (recipe.id)}
                <RecipeCard {...recipe}/>
            {/each}
        </div>
        {#if hasMore && onLoadMore && !isServerSearching}
            <div class="flex justify-center pt-2">
                <Button disabled={loadingMore} onclick={onLoadMore} variant="outline" class="min-h-11 min-w-40">
                    {#if loadingMore}
                        <Loader2 class="size-4 animate-spin"/>
                        {m["recipe.list.loadingMore"]()}
                    {:else}
                        {m["recipe.list.loadMore"]()}
                    {/if}
                </Button>
            </div>
        {/if}
    {/if}
</div>
