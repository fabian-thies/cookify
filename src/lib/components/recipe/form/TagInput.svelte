<script lang="ts">
    import {onMount, tick, untrack} from "svelte";
    import {Label} from "$lib/components/ui/label/index.js";
    import {Input} from "$lib/components/ui/input/index.js";
    import * as Popover from "$lib/components/ui/popover";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import {getAvailableTags} from "$lib/functions/tag.remote";
    import {
        canonicalizeTag,
        cleanTagName,
        getStandardTagGroups,
        MAX_RECIPE_TAGS,
        MAX_TAG_LENGTH,
        TAG_CATEGORY_ORDER,
        tagKey,
        type TagCategoryKey
    } from "$lib/tags";
    import {ChevronDown, ChevronUp, Plus, Tag, X} from "lucide-svelte";

    type SuggestionItem = {
        name: string;
        count: number;
        isStandard: boolean;
    };

    const {initialTags = []}: {initialTags?: string[]} = $props();

    const locale = $derived(getLocale());
    const standardGroups = $derived(getStandardTagGroups(locale));

    const categoryLabels: Record<TagCategoryKey, () => string> = {
        category: () => m["recipe.form.details.tagsCategory"](),
        cuisine: () => m["recipe.form.details.tagsCuisine"](),
        diet: () => m["recipe.form.details.tagsDiet"](),
        occasion: () => m["recipe.form.details.tagsOccasion"]()
    };

    function extractNames(items: string[]): string[] {
        const result: string[] = [];
        const seen = new Set<string>();
        for (const item of items) {
            const cleaned = cleanTagName(item);
            const key = tagKey(cleaned);
            if (key && !seen.has(key)) {
                seen.add(key);
                result.push(cleaned);
            }
        }
        return result.slice(0, MAX_RECIPE_TAGS);
    }

    let input = $state<HTMLInputElement | null>(null);
    let tagInput = $state("");
    let tags = $state<string[]>(untrack(() => extractNames(initialTags)));
    let availableDbTags = $state<{ name: string; count: number }[]>([]);
    let dropdownOpen = $state(false);
    let side = $state<"top" | "bottom">("top");
    const collisionPadding = {top: 84, bottom: 128, left: 12, right: 12};
    let showCatalog = $state(false);
    let highlightedIndex = $state(-1);
    let listbox = $state<HTMLDivElement>();
    let listHeight = $state(0);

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

    const limitReached = $derived(tags.length >= MAX_RECIPE_TAGS);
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
    const isListboxOpen = $derived(dropdownOpen && !limitReached && totalOptionCount > 0);
    const activeOptionId = $derived(
        isListboxOpen && highlightedIndex >= 0 && highlightedIndex < totalOptionCount
            ? `tag-option-${highlightedIndex}`
            : undefined
    );

    $effect(() => {
        if (!activeOptionId || !listbox || !listHeight) return;
        const panel = listbox;
        const id = activeOptionId;
        // Measure after positioning. WebKit can flip the panel as suggestions change.
        const frame = requestAnimationFrame(() => {
            const option = panel.querySelector<HTMLElement>("#" + id);
            if (!option) return;
            const bottom = option.offsetTop + option.offsetHeight;
            if (option.offsetTop < panel.scrollTop) panel.scrollTop = option.offsetTop;
            else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
        });
        return () => cancelAnimationFrame(frame);
    });

    const addTagValue = (raw: string) => {
        if (limitReached) {
            tagInput = "";
            dropdownOpen = false;
            return;
        }
        const canonical = canonicalizeTag(raw, {locale, existingTags: existingTagNames});
        const key = tagKey(canonical);
        if (key && !selectedKeys.has(key)) {
            tags = [...tags, canonical];
            dropdownOpen = false;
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

    const removeTag = async (index: number) => {
        tags = tags.filter((_, i) => i !== index);
        await tick();
        const next = document.getElementById(`remove-tag-${Math.min(index, tags.length - 1)}`);
        (next ?? input)?.focus();
    };

    function openSuggestions() {
        if (!input || limitReached) return;
        // Keep short and long suggestion lists on the same side of the keyboard focus.
        const rect = input.getBoundingClientRect();
        const top = window.visualViewport?.offsetTop ?? 0;
        const bottom = top + (window.visualViewport?.height ?? window.innerHeight);
        const above = rect.top - top - collisionPadding.top;
        const below = bottom - rect.bottom - collisionPadding.bottom;
        side = above >= below ? "top" : "bottom";
        dropdownOpen = true;
    }

    const handleKeydown = (event: KeyboardEvent) => {
        if (event.isComposing) return;
        if (limitReached && event.key !== "Backspace") {
            if (event.key === "Enter") event.preventDefault();
            return;
        }
        if (event.key === "ArrowDown") {
            if (totalOptionCount === 0) return;
            event.preventDefault();
            openSuggestions();
            highlightedIndex = (highlightedIndex + 1) % totalOptionCount;
        } else if (event.key === "ArrowUp") {
            if (totalOptionCount === 0) return;
            event.preventDefault();
            openSuggestions();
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
            event.preventDefault();
            tags = tags.slice(0, -1);
        }
    };

    const handleBlur = () => {
        dropdownOpen = false;
        highlightedIndex = -1;
    };
</script>

<div class="flex min-w-0 flex-col gap-2">
    <div class="flex flex-wrap items-center justify-between gap-x-2">
        <Label for="tagInput" class="gap-1.5">
            <Tag class="size-4 text-primary" aria-hidden="true"/>
            {m["recipe.form.details.tagsLabel"]()}
        </Label>
        <button type="button"
                class="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md text-xs font-medium text-muted-foreground transition hover:text-foreground"
                onclick={() => showCatalog = !showCatalog} aria-expanded={showCatalog}
                aria-controls={showCatalog ? "tag-catalog" : undefined}>
            {m["recipe.form.details.tagsSuggestions"]()}
            {#if showCatalog}
                <ChevronUp class="size-3.5"/>
            {:else}
                <ChevronDown class="size-3.5"/>
            {/if}
        </button>
    </div>

    {#if showCatalog}
        <div id="tag-catalog" class="flex min-w-0 flex-col gap-3 rounded-lg border border-border/70 bg-muted/30 p-3">
            {#each TAG_CATEGORY_ORDER as category (category)}
                <div class="flex min-w-0 flex-col gap-1.5">
                    <p class="text-xs font-medium text-muted-foreground">{categoryLabels[category]()}</p>
                    <div class="flex flex-wrap gap-1.5">
                        {#each standardGroups[category] as label (label)}
                            {@const active = selectedKeys.has(tagKey(label))}
                            <button type="button" aria-pressed={active} disabled={!active && limitReached}
                                    class="inline-flex min-h-9 max-w-full cursor-pointer items-center rounded-full border px-2.5 text-xs font-medium wrap-anywhere transition-colors disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 {active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-accent dark:bg-input/20 dark:hover:bg-input/40'}"
                                    onclick={() => toggleTagValue(label)}>
                                {label}
                            </button>
                        {/each}
                    </div>
                </div>
            {/each}
        </div>
    {/if}

    <Input bind:value={tagInput} bind:ref={input} id="tagInput" role="combobox"
           aria-expanded={isListboxOpen} aria-autocomplete="list" aria-describedby="tag-hint"
           aria-controls={isListboxOpen ? "tag-suggestions-listbox" : undefined}
           aria-activedescendant={activeOptionId} autocomplete="off" maxlength={MAX_TAG_LENGTH}
           onfocus={openSuggestions} onclick={openSuggestions}
           oninput={() => { openSuggestions(); highlightedIndex = -1; }}
           onkeydown={handleKeydown} onblur={handleBlur}
           placeholder={limitReached ? `${MAX_RECIPE_TAGS}/${MAX_RECIPE_TAGS}` : m["recipe.form.details.tagsPlaceholder"]()}
           readonly={limitReached} enterkeyhint="done" type="text"/>

    <Popover.Root open={isListboxOpen} onOpenChange={open => { if (!open) handleBlur(); }}>
        <Popover.Content customAnchor={input} trapFocus={false} {side} strategy="fixed" portalProps={{disabled: true}}
                         {collisionPadding}
                         onOpenAutoFocus={event => event.preventDefault()} onCloseAutoFocus={event => event.preventDefault()}
                         onmousedown={event => event.preventDefault()}
                         class="w-(--bits-popover-anchor-width) rounded-lg p-0">
            <div id="tag-suggestions-listbox" role="listbox" aria-label={m["recipe.form.details.tagsLabel"]()}
                 bind:this={listbox} bind:clientHeight={listHeight}
                 class="scrollbar-thin relative max-h-[min(15rem,var(--bits-popover-content-available-height))] overflow-y-auto overscroll-contain p-1">
                {#each filteredSuggestions as suggestion, idx (suggestion.name)}
                    <button id={`tag-option-${idx}`} role="option" aria-selected={highlightedIndex === idx}
                            type="button" tabindex="-1"
                            class="flex min-h-11 w-full cursor-pointer scroll-m-0 items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent aria-selected:bg-accent aria-selected:text-accent-foreground"
                            onclick={() => addTagValue(suggestion.name)}>
                        <span class="min-w-0 wrap-anywhere">{suggestion.name}</span>
                        {#if suggestion.count > 0}
                            <span class="ml-2 shrink-0 text-xs text-muted-foreground">{suggestion.count}</span>
                        {/if}
                    </button>
                {/each}
                {#if customCandidate}
                    <button id={`tag-option-${filteredSuggestions.length}`} role="option" aria-selected={highlightedIndex === filteredSuggestions.length}
                            type="button" tabindex="-1"
                            class="flex min-h-11 w-full cursor-pointer scroll-m-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-accent aria-selected:bg-accent aria-selected:text-accent-foreground"
                            onclick={() => addTagValue(customCandidate)}>
                        <Plus class="size-4 shrink-0 text-primary" aria-hidden="true"/>
                        <span class="min-w-0 wrap-anywhere">{m["recipe.form.details.tagsCreateCustom"]({tag: customCandidate})}</span>
                    </button>
                {/if}
            </div>
        </Popover.Content>
    </Popover.Root>

    <p id="tag-hint" class="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {limitReached ? m["recipe.form.details.tagLimit"]({count: MAX_RECIPE_TAGS}) : m["recipe.form.details.tagsHint"]()}
    </p>

    {#if tags.length > 0}
        <div class="flex min-w-0 flex-wrap gap-2">
            {#each tags as tag, index (tag)}
                <button id={`remove-tag-${index}`} type="button"
                        class="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-2xl bg-secondary px-3 py-1 text-left text-sm text-secondary-foreground hover:bg-accent"
                        aria-label={m["actions.delete"]() + ": " + tag} onclick={() => removeTag(index)}>
                    <span class="min-w-0 wrap-anywhere">{tag}</span>
                    <X class="size-4 shrink-0" aria-hidden="true"/>
                </button>
                <input type="hidden" name="tags[]" value={tag}/>
            {/each}
        </div>
    {/if}
</div>
