<script lang="ts">
    import {onMount, tick} from "svelte";
    import {Check, SlidersHorizontal, X} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {type RecipeFilterState} from "$lib/recipe-filters";
    import {difficultySelectOptions} from "$lib/types/recipe";
    import {tagKey} from "$lib/tags";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import {Badge} from "$lib/components/ui/badge";
    import {Checkbox} from "$lib/components/ui/checkbox";
    import {Label} from "$lib/components/ui/label";
    import * as Dialog from "$lib/components/ui/dialog";
    import SelectComponent from "$lib/components/ui/select/SelectComponent.svelte";
    import SearchField from "$lib/components/SearchField.svelte";

    interface Props {
        filters: RecipeFilterState;
        tags: { name: string; count: number }[];
        serverSearch: boolean;
        loading: boolean;
    }
    let {filters = $bindable(), tags, serverSearch, loading}: Props = $props();

    const id = $props.id();
    let open = $state(false);
    let ready = $state(false);
    onMount(() => { ready = true; });
    let tagSearch = $state("");
    let searchInput = $state<HTMLInputElement>();
    let filterButton = $state<HTMLButtonElement | null>(null);
    const defaults = {difficulty: "", cookTime: "", tag: "", author: ""};
    let draft = $state({...defaults});
    const levels = [{value: "", label: m["recipe.list.allLevels"]()}, ...difficultySelectOptions];
    const times = [
        {value: "", label: m["recipe.list.cookTime.options.any"]()},
        {value: "0-15", label: m["recipe.list.cookTime.options.upTo15"]()},
        {value: "15-30", label: m["recipe.list.cookTime.options.from15To30"]()},
        {value: "30-60", label: m["recipe.list.cookTime.options.from30To60"]()},
        {value: "60+", label: m["recipe.list.cookTime.options.over60"]()}
    ];
    const sortOptions = $derived([
        {value: "recent", label: serverSearch && filters.search.trim() && !filters.ingredientsOnly
            ? m["recipe.list.byRelevance"]() : m["recipe.list.sort.options.recent"]()},
        {value: "rating", label: m["recipe.list.sort.options.rating"]()},
        {value: "cookTime", label: m["recipe.list.sort.options.cookTime"]()},
        {value: "lastCooked", label: m["recipe.list.sort.options.lastCooked"]()},
        {value: "popular", label: m["recipe.list.mostViewed"]()}
    ]);

    const visibleTags = $derived(tags.filter(tag => tagKey(tag.name).includes(tagKey(tagSearch))));
    const chips = $derived([
        {key: "difficulty", text: levels.find(item => item.value === filters.difficulty)?.label},
        {key: "cookTime", text: times.find(item => item.value === filters.cookTime)?.label},
        {key: "tag", text: tags.find(item => tagKey(item.name) === tagKey(filters.tag))?.name ?? filters.tag},
        {key: "author", text: m["recipe.list.mine"]()}
    ].filter(item => filters[item.key as keyof typeof defaults]));

    export function focusSearch() {
        searchInput?.focus();
    }

    function changeOpen(next: boolean) {
        open = next;
        if (next) {
            const {difficulty, cookTime, tag, author} = filters;
            draft = {difficulty, cookTime, tag, author};
            tagSearch = "";
        }
    }

    async function removeFilter(key?: string) {
        filters = {...filters, ...(key ? {[key]: ""} : defaults)};
        await tick();
        filterButton?.focus();
    }
</script>

<div inert={!ready} class="flex min-w-0 flex-col gap-2">
    <div class="grid min-w-0 grid-cols-1 items-center gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:gap-3">
        <SearchField
            bind:ref={searchInput}
            bind:value={filters.search}
            maxLength={100}
            label={filters.ingredientsOnly ? m["recipe.list.ingredientSearchLabel"]() : m["recipe.list.searchPlaceholder"]()}
            placeholder={filters.ingredientsOnly ? m["recipe.list.ingredientSearchPlaceholder"]() : undefined}
            describedBy={filters.ingredientsOnly ? id + "-hint" : undefined}
            busy={loading && !!filters.search.trim()}
        />
        <div class="flex min-w-0 items-stretch gap-2 max-[20rem]:flex-col">
            <SelectComponent
                options={sortOptions}
                groupLabel={m["recipe.list.sortGroupLabel"]()}
                name="sort"
                class="min-h-11 flex-1 text-sm max-[20rem]:w-full max-[20rem]:flex-none data-[size=default]:min-h-11 md:w-52 md:flex-none"
                bind:value={filters.sort}
            />

            <Dialog.Root {open} onOpenChange={changeOpen}>
                <Dialog.Trigger
                    bind:ref={filterButton}
                    class={buttonVariants({ variant: "outline", class: "min-h-11 shrink-0 border-control px-3" })}
                >
                    <SlidersHorizontal class="size-4" aria-hidden="true"/>
                    {m["recipe.list.filter"]()}
                    {#if chips.length}
                        <span class="grid size-5 place-content-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{chips.length}</span>
                    {/if}
                </Dialog.Trigger>
                <Dialog.Content class="grid-rows-[auto_minmax(8rem,1fr)_auto] gap-3 sm:max-w-xl {tags.length > 6 ? 'h-[min(100dvh,34rem)]' : ''}">
                    <Dialog.Header>
                        <Dialog.Title>{m["recipe.list.filterTitle"]()}</Dialog.Title>
                        <Dialog.Description class="sr-only">{m["recipe.list.filterDescription"]()}</Dialog.Description>
                    </Dialog.Header>

                    <div class="-mx-1.5 flex min-w-0 flex-col gap-3 overflow-y-auto p-1.5">
                        <div class="grid min-w-0 grid-cols-1 gap-x-4 gap-y-3 min-[450px]:grid-cols-2">
                            <div class="min-w-0 space-y-2">
                                <Label for={id + "-level"}>{m["recipe.list.groupLabel"]()}</Label>
                                <SelectComponent id={id + "-level"} options={levels} bind:value={draft.difficulty}/>
                            </div>
                            <div class="min-w-0 space-y-2">
                                <Label for={id + "-time"}>{m["recipe.list.cookTimeGroupLabel"]()}</Label>
                                <SelectComponent id={id + "-time"} options={times} bind:value={draft.cookTime}/>
                            </div>
                        </div>

                        <Label class="flex min-h-11 w-fit cursor-pointer items-center gap-2.5">
                            <Checkbox
                                checked={draft.author === "user"}
                                onCheckedChange={checked => draft.author = checked ? "user" : ""}
                                class="size-5"
                            />
                            {m["recipe.list.mine"]()}
                        </Label>

                        {#if tags.length}
                            <fieldset class="min-w-0 space-y-2 [&_input]:scroll-mt-9">
                                <legend class="mb-2 text-sm font-medium">{m["recipe.list.tagsGroupLabel"]()}</legend>
                                {#if tags.length > 6}
                                    <SearchField bind:value={tagSearch} label={m["recipe.list.tagsSearchPlaceholder"]()}/>
                                {/if}
                                <div class="grid min-w-0 grid-cols-1 gap-1 min-[450px]:max-h-52 min-[450px]:overflow-y-auto rounded-xl border bg-background/50 p-1 min-[450px]:grid-cols-2">
                                    {#each visibleTags as tag (tag.name)}
                                        {@const selected = !!draft.tag && tagKey(tag.name) === tagKey(draft.tag)}
                                        <button
                                            type="button"
                                            aria-pressed={selected}
                                            class="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm -outline-offset-2 transition hover:bg-accent aria-pressed:bg-primary/15 aria-pressed:text-primary"
                                            onclick={() => draft.tag = selected ? "" : tag.name}
                                        >
                                            <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{tag.name}</span>
                                            {#if selected}<Check class="size-4 shrink-0" aria-hidden="true"/>{/if}
                                            <span class="text-xs text-muted-foreground">{tag.count}</span>
                                        </button>
                                    {:else}
                                        <p class="col-span-full p-3 text-sm text-muted-foreground" role="status">{m["recipe.list.tagsEmpty"]()}</p>
                                    {/each}
                                </div>
                            </fieldset>
                        {/if}
                    </div>

                    <Dialog.Footer class="flex-row items-stretch justify-between border-t pt-4 sm:justify-between">
                        <Button variant="ghost" class="min-h-11 shrink-0 px-2 max-[380px]:text-xs" onclick={() => {draft = {...defaults}; tagSearch = "";}}>
                            {m["recipe.list.reset"]()}
                        </Button>
                        <Button class="min-h-11 px-3" onclick={() => {filters = {...filters, ...draft}; open = false;}}>
                            {m["recipe.list.showResults"]()}
                        </Button>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog.Root>
        </div>
    </div>

    {#if serverSearch}
        <div class="-my-1 flex min-w-0 flex-wrap items-center gap-x-4">
            <Label class="flex min-h-11 w-fit cursor-pointer items-center gap-2">
                <Checkbox bind:checked={filters.ingredientsOnly} class="size-[1.125rem]"/>
                {m["recipe.list.ingredientsOnly"]()}
            </Label>
            {#if filters.ingredientsOnly}
                <p id={id + "-hint"} class="pb-2 text-sm text-muted-foreground sm:py-0">{m["recipe.list.ingredientSearchHint"]()}</p>
            {/if}
        </div>
    {/if}

    {#if chips.length}
        <div class="flex min-w-0 flex-wrap items-center gap-2">
            {#each chips as chip (chip.key)}
                <Badge variant="outline" class="min-w-0 max-w-full rounded-xl border-primary/40 bg-primary/10 p-0 text-sm text-primary">
                    <button
                        type="button"
                        class="flex min-h-10 min-w-0 items-center gap-2 whitespace-normal rounded-xl px-3 py-1.5 text-left hover:bg-primary/10 focus-visible:-outline-offset-2 pointer-coarse:min-h-11"
                        onclick={() => removeFilter(chip.key)}
                        aria-label={m["recipe.list.dismissFilter"]({name: chip.text ?? ""})}
                    >
                        <span class="min-w-0 [overflow-wrap:anywhere]">{chip.text}</span>
                        <X class="size-4 shrink-0" aria-hidden="true"/>
                    </button>
                </Badge>
            {/each}
            {#if chips.length > 1}
                <Button variant="ghost" size="sm" onclick={() => removeFilter()}>{m["recipe.list.clearAll"]()}</Button>
            {/if}
        </div>
    {/if}
</div>
