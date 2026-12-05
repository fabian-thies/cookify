<script lang="ts">
    import {onMount, untrack} from "svelte";
    import {Label} from "$lib/components/ui/label/index.js";
    import {Input} from "$lib/components/ui/input/index.js";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import {getAvailableTags} from "$lib/functions/tag.remote";
    import {
        canonicalizeTag,
        cleanTagName,
        getStandardTagGroups,
        MAX_RECIPE_TAGS,
        TAG_CATEGORY_ORDER,
        tagKey,
        type TagCategoryKey
    } from "$lib/tags";
    import {ChevronDown, ChevronUp, Plus, Tag, X} from "lucide-svelte";

    type TagLike = { name: string };
    type SuggestionItem = {
        name: string;
        count: number;
        isStandard: boolean;
    };

    const {
        initialTags = [],
        tagsProp
    }: {
        initialTags?: (string | TagLike)[];
        tagsProp?: string[];
    } = $props();

    const locale = $derived(getLocale());
    const standardGroups = $derived(getStandardTagGroups(locale));

    const categoryLabels: Record<TagCategoryKey, () => string> = {
        category: () => m["recipe.form.details.tagsCategory"](),
        cuisine: () => m["recipe.form.details.tagsCuisine"](),
        diet: () => m["recipe.form.details.tagsDiet"](),
        occasion: () => m["recipe.form.details.tagsOccasion"]()
    };

    function extractNames(items: (string | TagLike)[]): string[] {
        const result: string[] = [];
        const seen = new Set<string>();
        for (const item of items) {
            const raw = typeof item === "string" ? item : item?.name ?? "";
            const cleaned = cleanTagName(raw);
            const key = tagKey(cleaned);
            if (key && !seen.has(key)) {
                seen.add(key);
                result.push(cleaned);
            }
        }
        return result.slice(0, MAX_RECIPE_TAGS);
    }

    let tagInput = $state("");
    let tags = $state<string[]>(untrack(() => extractNames(initialTags.length > 0 ? initialTags : (tagsProp ?? []))));
    let availableDbTags = $state<{ name: string; count: number }[]>([]);
    let dropdownOpen = $state(false);
    let showCatalog = $state(false);
    let highlightedIndex = $state(-1);

    onMount(() => {
        let active = true;
        queueMicrotask(() => {
            if (!active) return;
            getAvailableTags().run()
                .then((rows) => {
                    if (active) availableDbTags = rows;
                })
                .catch(() => {
                    // Fall back to curated standard tags when offline or unavailable.
                });
        });
        return () => {
            active = false;
        };
    });

    $effect(() => {
        if (tagsProp !== undefined) {
            tags = extractNames(tagsProp);
        }
    });

    const selectedKeys = $derived(new Set(tags.map((t) => tagKey(t))));
    const existingTagNames = $derived(availableDbTags.map((t) => t.name));

    const allSuggestions = $derived.by(() => {
        const byKey = new Map<string, SuggestionItem>();

        for (const category of TAG_CATEGORY_ORDER) {
            for (const label of standardGroups[category]) {
                byKey.set(tagKey(label), {
                    name: label,
                    count: 0,
                    isStandard: true
                });
            }
        }

        for (const dbTag of availableDbTags) {
            const key = tagKey(dbTag.name);
            const existing = byKey.get(key);
            if (existing) {
                existing.count = dbTag.count;
            } else {
                byKey.set(key, {
                    name: dbTag.name,
                    count: dbTag.count,
                    isStandard: false
                });
            }
        }

        return Array.from(byKey.values());
    });

    const filteredSuggestions = $derived.by(() => {
        const query = tagKey(tagInput);
        return allSuggestions
            .filter((item) => {
                const key = tagKey(item.name);
                if (selectedKeys.has(key)) return false;
                if (!query) return true;
                return key.includes(query);
            })
            .sort((a, b) => {
                if (query) {
                    const aStarts = tagKey(a.name).startsWith(query) ? 1 : 0;
                    const bStarts = tagKey(b.name).startsWith(query) ? 1 : 0;
                    if (aStarts !== bStarts) return bStarts - aStarts;
                }
                if (b.count !== a.count) return b.count - a.count;
                if (a.isStandard !== b.isStandard) return a.isStandard ? -1 : 1;
                return a.name.localeCompare(b.name);
            })
            .slice(0, 12);
    });

    const customCandidate = $derived.by(() => {
        const cleaned = cleanTagName(tagInput);
        if (!cleaned) return null;
        const key = tagKey(cleaned);
        if (selectedKeys.has(key)) return null;
        if (filteredSuggestions.some((item) => tagKey(item.name) === key)) return null;
        return canonicalizeTag(cleaned, {locale, existingTags: existingTagNames});
    });

    const totalOptionCount = $derived(filteredSuggestions.length + (customCandidate ? 1 : 0));
    const isListboxOpen = $derived(dropdownOpen && tags.length < MAX_RECIPE_TAGS && totalOptionCount > 0);
    const activeOptionId = $derived(
        isListboxOpen && highlightedIndex >= 0 && highlightedIndex < totalOptionCount
            ? `tag-option-${highlightedIndex}`
            : undefined
    );

    const addTagValue = (raw: string) => {
        if (tags.length >= MAX_RECIPE_TAGS) {
            tagInput = "";
            dropdownOpen = false;
            return;
        }
        const canonical = canonicalizeTag(raw, {locale, existingTags: existingTagNames});
        const key = tagKey(canonical);
        if (key && !selectedKeys.has(key)) {
            tags = [...tags, canonical];
            if (tags.length >= MAX_RECIPE_TAGS) {
                dropdownOpen = false;
            }
        }
        tagInput = "";
        highlightedIndex = -1;
    };

    const toggleTagValue = (name: string) => {
        const key = tagKey(name);
        if (selectedKeys.has(key)) {
            tags = tags.filter((t) => tagKey(t) !== key);
        } else {
            addTagValue(name);
        }
    };

    const removeTag = (index: number) => {
        tags = tags.filter((_, i) => i !== index);
    };

    const handleKeydown = (event: KeyboardEvent) => {
        if (event.key === "ArrowDown") {
            if (totalOptionCount === 0) return;
            event.preventDefault();
            dropdownOpen = true;
            highlightedIndex = (highlightedIndex + 1) % totalOptionCount;
        } else if (event.key === "ArrowUp") {
            if (totalOptionCount === 0) return;
            event.preventDefault();
            dropdownOpen = true;
            highlightedIndex = highlightedIndex <= 0 ? totalOptionCount - 1 : highlightedIndex - 1;
        } else if (event.key === "Escape") {
            dropdownOpen = false;
            highlightedIndex = -1;
        } else if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            if (dropdownOpen && highlightedIndex >= 0 && highlightedIndex < filteredSuggestions.length) {
                addTagValue(filteredSuggestions[highlightedIndex].name);
            } else if (dropdownOpen && customCandidate && highlightedIndex === filteredSuggestions.length) {
                addTagValue(customCandidate);
            } else if (tagInput.trim()) {
                addTagValue(tagInput);
            }
        } else if (event.key === "Backspace" && tagInput === "" && tags.length > 0) {
            tags = tags.slice(0, -1);
        }
    };

    const handleBlur = () => {
        dropdownOpen = false;
        highlightedIndex = -1;
    };
</script>

<div class="flex w-full flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
        <Label for="tagInput" class="flex items-center gap-1.5">
            <Tag class="size-4 text-muted-foreground" aria-hidden="true"/>
            {m["recipe.form.details.tagsLabel"]()}
        </Label>
        <button
            type="button"
            class="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition hover:text-foreground"
            onclick={() => showCatalog = !showCatalog}
            aria-expanded={showCatalog}
        >
            {m["recipe.form.details.tagsSuggestions"]()}
            {#if showCatalog}
                <ChevronUp class="size-3.5"/>
            {:else}
                <ChevronDown class="size-3.5"/>
            {/if}
        </button>
    </div>

    <div class="relative">
        <Input
            bind:value={tagInput}
            id="tagInput"
            role="combobox"
            aria-expanded={isListboxOpen}
            aria-autocomplete="list"
            aria-controls={isListboxOpen ? "tag-suggestions-listbox" : undefined}
            aria-activedescendant={activeOptionId}
            autocomplete="off"
            onfocus={() => dropdownOpen = true}
            oninput={() => {
                dropdownOpen = true;
                highlightedIndex = -1;
            }}
            onkeydown={handleKeydown}
            onblur={handleBlur}
            placeholder={m["recipe.form.details.tagsPlaceholder"]()}
            disabled={tags.length >= MAX_RECIPE_TAGS}
            type="text"
        />

        {#if isListboxOpen}
            <ul
                id="tag-suggestions-listbox"
                role="listbox"
                onmousedown={(e) => e.preventDefault()}
                class="scrollbar-thin absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
            >
                {#each filteredSuggestions as suggestion, idx (suggestion.name)}
                    <li id={`tag-option-${idx}`} role="option" aria-selected={highlightedIndex === idx}>
                        <button
                            type="button"
                            tabindex="-1"
                            class="flex min-h-9 w-full items-center justify-between rounded-sm px-2.5 py-1.5 text-left text-sm transition-colors {highlightedIndex === idx ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'}"
                            onclick={() => addTagValue(suggestion.name)}
                        >
                            <span class="truncate">{suggestion.name}</span>
                            {#if suggestion.count > 0}
                                <span class="ml-2 shrink-0 text-xs text-muted-foreground">{suggestion.count}</span>
                            {/if}
                        </button>
                    </li>
                {/each}

                {#if customCandidate}
                    <li id={`tag-option-${filteredSuggestions.length}`} role="option" aria-selected={highlightedIndex === filteredSuggestions.length}>
                        <button
                            type="button"
                            tabindex="-1"
                            class="flex min-h-9 w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm transition-colors {highlightedIndex === filteredSuggestions.length ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'}"
                            onclick={() => addTagValue(customCandidate)}
                        >
                            <Plus class="size-3.5 shrink-0 text-primary"/>
                            <span class="truncate">{m["recipe.form.details.tagsCreateCustom"]({tag: customCandidate})}</span>
                        </button>
                    </li>
                {/if}
            </ul>
        {/if}
    </div>

    <p class="text-xs text-muted-foreground">{m["recipe.form.details.tagsHint"]()}</p>

    {#if showCatalog}
        <div class="flex flex-col gap-3 rounded-lg border border-border/70 bg-muted/30 p-3">
            {#each TAG_CATEGORY_ORDER as category (category)}
                <div class="flex flex-col gap-1.5">
                    <p class="text-xs font-medium text-muted-foreground">{categoryLabels[category]()}</p>
                    <div class="flex flex-wrap gap-1.5">
                        {#each standardGroups[category] as label (label)}
                            {@const active = selectedKeys.has(tagKey(label))}
                            <button
                                type="button"
                                aria-pressed={active}
                                disabled={!active && tags.length >= MAX_RECIPE_TAGS}
                                class="inline-flex min-h-8 items-center rounded-full border px-2.5 text-xs font-medium transition-colors {active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-accent dark:bg-input/20 dark:hover:bg-input/40'}"
                                onclick={() => toggleTagValue(label)}
                            >
                                {label}
                            </button>
                        {/each}
                    </div>
                </div>
            {/each}
        </div>
    {/if}

    {#if tags.length > 0}
        <div class="mt-1 flex flex-wrap gap-2">
            {#each tags as tag, index (tag)}
                <button
                    type="button"
                    class="inline-flex min-h-11 items-center gap-2 rounded-full bg-secondary px-3 text-sm text-secondary-foreground"
                    aria-label={m["actions.delete"]() + ": " + tag}
                    onclick={() => removeTag(index)}
                >
                    {tag}
                    <X class="size-4"/>
                </button>
                <input type="hidden" name="tags[]" value={tag}/>
            {/each}
        </div>
    {/if}
</div>
