<script lang="ts">
    import {onMount} from "svelte";
    import {Button} from "$lib/components/ui/button/index.js";
    import {Input} from "$lib/components/ui/input/index.js";
    import {Label} from "$lib/components/ui/label/index.js";
    import {Badge} from "$lib/components/ui/badge/index.js";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import {deleteTag, getAdminTags, renameTag} from "$lib/functions/tag.remote";
    import {cleanTagName, getStandardTags, MAX_TAG_LENGTH, tagKey} from "$lib/tags";
    import type {AdminTagSummary} from "$lib/server/db/tags";
    import {toast} from "svelte-sonner";
    import {Loader2, Pencil, Search, Sparkles, Tag, Trash2} from "lucide-svelte";

    type FilterMode = "all" | "custom" | "variants";

    let tags = $state<AdminTagSummary[]>([]);
    let loading = $state(true);
    let loadError = $state(false);
    let search = $state("");
    let filterMode = $state<FilterMode>("all");
    let busyKey = $state<string | null>(null);

    // Rename / merge dialog state
    let renameDialogOpen = $state(false);
    let renameSource = $state<AdminTagSummary | null>(null);
    let renameTarget = $state("");
    let isRenaming = $state(false);

    // Delete dialog state
    let deleteDialogOpen = $state(false);
    let deleteTarget = $state<AdminTagSummary | null>(null);
    let isDeleting = $state(false);

    const locale = $derived(getLocale());
    const standardTags = $derived(getStandardTags(locale));

    async function loadTags() {
        loading = true;
        loadError = false;
        try {
            tags = await getAdminTags().run();
        } catch {
            loadError = true;
        } finally {
            loading = false;
        }
    }

    onMount(() => {
        let active = true;
        queueMicrotask(() => {
            if (active) loadTags();
        });
        return () => {
            active = false;
        };
    });

    const variantCount = $derived(tags.filter((t) => t.variants.length > 1).length);
    const customCount = $derived(tags.filter((t) => !t.isStandard).length);

    $effect(() => {
        if (filterMode === "variants" && variantCount === 0) {
            filterMode = "all";
        }
    });

    const filteredTags = $derived.by(() => {
        const query = tagKey(search);
        return tags.filter((tag) => {
            if (filterMode === "custom" && tag.isStandard) return false;
            if (filterMode === "variants" && tag.variants.length <= 1) return false;
            if (!query) return true;
            return (
                tagKey(tag.name).includes(query) ||
                tag.variants.some((v) => tagKey(v).includes(query))
            );
        });
    });

    const mergeExistingTarget = $derived.by(() => {
        if (!renameSource) return null;
        const targetKey = tagKey(renameTarget);
        if (!targetKey || targetKey === tagKey(renameSource.name)) return null;
        return tags.find((t) => tagKey(t.name) === targetKey)?.name ?? null;
    });

    const renameSuggestions = $derived.by(() => {
        if (!renameSource) return [];
        const sourceKey = tagKey(renameSource.name);
        const query = tagKey(renameTarget);
        const byKey = new Map<string, string>();
        for (const std of standardTags) {
            const key = tagKey(std);
            if (key !== sourceKey) byKey.set(key, std);
        }
        for (const existing of tags) {
            const key = tagKey(existing.name);
            if (key !== sourceKey && !byKey.has(key)) byKey.set(key, existing.name);
        }
        return Array.from(byKey.values())
            .filter((name) => !query || tagKey(name).includes(query))
            .slice(0, 8);
    });

    function openRenameDialog(tag: AdminTagSummary) {
        renameSource = tag;
        renameTarget = tag.name;
        renameDialogOpen = true;
    }

    function openDeleteDialog(tag: AdminTagSummary) {
        deleteTarget = tag;
        deleteDialogOpen = true;
    }

    async function handleUnifyVariants(tag: AdminTagSummary) {
        try {
            busyKey = tagKey(tag.name);
            await renameTag({fromName: tag.name, toName: tag.name});
            toast.success(m["admin.tags.renamedSuccess"]());
            await loadTags();
        } catch {
            toast.error(m["actions.error"]());
        } finally {
            busyKey = null;
        }
    }

    async function handleRenameSubmit(e: SubmitEvent) {
        e.preventDefault();
        if (!renameSource) return;
        const cleanedTarget = cleanTagName(renameTarget);
        if (!cleanedTarget) return;

        try {
            isRenaming = true;
            await renameTag({fromName: renameSource.name, toName: cleanedTarget});
            toast.success(m["admin.tags.renamedSuccess"]());
            renameDialogOpen = false;
            renameSource = null;
            await loadTags();
        } catch {
            toast.error(m["actions.error"]());
        } finally {
            isRenaming = false;
        }
    }

    async function handleDeleteConfirm() {
        if (!deleteTarget) return;
        try {
            isDeleting = true;
            await deleteTag({name: deleteTarget.name});
            toast.success(m["admin.tags.deletedSuccess"]());
            deleteDialogOpen = false;
            deleteTarget = null;
            await loadTags();
        } catch {
            toast.error(m["actions.error"]());
        } finally {
            isDeleting = false;
        }
    }
</script>

<div class="space-y-4">
    <div class="space-y-1">
        <div class="flex items-center gap-2">
            <Tag size={16} class="text-muted-foreground"/>
            <h3 class="text-sm font-medium">{m["admin.tags.title"]()}</h3>
        </div>
        <p class="text-sm text-muted-foreground">{m["admin.tags.description"]()}</p>
    </div>

    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative flex-1 sm:max-w-xs">
            <Search class="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/>
            <Input
                bind:value={search}
                type="search"
                placeholder={m["admin.tags.searchPlaceholder"]()}
                class="pl-8"
            />
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
            <Button
                type="button"
                size="sm"
                variant={filterMode === "all" ? "default" : "outline"}
                onclick={() => filterMode = "all"}
            >
                {m["admin.tags.filterAll"]()} ({tags.length})
            </Button>
            <Button
                type="button"
                size="sm"
                variant={filterMode === "custom" ? "default" : "outline"}
                onclick={() => filterMode = "custom"}
            >
                {m["admin.tags.filterCustom"]()} ({customCount})
            </Button>
            {#if variantCount > 0}
                <Button
                    type="button"
                    size="sm"
                    variant={filterMode === "variants" ? "default" : "outline"}
                    onclick={() => filterMode = "variants"}
                >
                    {m["admin.tags.filterVariants"]()} ({variantCount})
                </Button>
            {/if}
        </div>
    </div>

    {#if loading}
        <div class="flex items-center justify-center py-8 text-sm text-muted-foreground">
            <Loader2 class="mr-2 size-4 animate-spin"/>
            {m.loading()}
        </div>
    {:else if loadError}
        <div class="flex items-center justify-between rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">
            <span class="text-destructive">{m["admin.tags.loadError"]()}</span>
            <Button type="button" size="sm" variant="outline" onclick={loadTags}>{m["actions.retry"]()}</Button>
        </div>
    {:else if filteredTags.length === 0}
        <p class="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            {m["admin.tags.empty"]()}
        </p>
    {:else}
        <div class="divide-y divide-border rounded-lg border border-border">
            {#each filteredTags as tag (tagKey(tag.name))}
                {@const hasVariants = tag.variants.length > 1}
                {@const isBusy = busyKey === tagKey(tag.name)}
                <div class="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div class="min-w-0 space-y-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="font-medium text-sm">{tag.name}</span>
                            <Badge variant={tag.isStandard ? "secondary" : "outline"} class="text-[11px]">
                                {tag.isStandard ? m["admin.tags.standardBadge"]() : m["admin.tags.customBadge"]()}
                            </Badge>
                            <span class="text-xs text-muted-foreground">
                                {m["admin.tags.recipeCount"]({count: tag.count})}
                            </span>
                        </div>
                        {#if hasVariants}
                            <p class="text-xs text-amber-600 dark:text-amber-400">
                                {m["admin.tags.variantsLabel"]({variants: tag.variants.join(", ")})}
                            </p>
                        {/if}
                    </div>

                    <div class="flex shrink-0 items-center gap-1.5">
                        {#if hasVariants}
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                disabled={isBusy}
                                onclick={() => handleUnifyVariants(tag)}
                                class="gap-1.5"
                            >
                                {#if isBusy}
                                    <Loader2 class="size-3.5 animate-spin"/>
                                {:else}
                                    <Sparkles class="size-3.5"/>
                                {/if}
                                {m["admin.tags.unify"]()}
                            </Button>
                        {/if}
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={m["admin.tags.rename"]() + ": " + tag.name}
                            onclick={() => openRenameDialog(tag)}
                            class="gap-1.5"
                        >
                            <Pencil class="size-3.5"/>
                            <span class="hidden md:inline">{m["admin.tags.rename"]()}</span>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={m["actions.delete"]() + ": " + tag.name}
                            onclick={() => openDeleteDialog(tag)}
                            class="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                            <Trash2 class="size-3.5"/>
                        </Button>
                    </div>
                </div>
            {/each}
        </div>
    {/if}
</div>

<Dialog.Root bind:open={renameDialogOpen}>
    <Dialog.Content class="sm:max-w-[460px]">
        <Dialog.Header>
            <Dialog.Title>{m["admin.tags.renameTitle"]()}</Dialog.Title>
            {#if renameSource}
                <Dialog.Description>
                    {m["admin.tags.renameDescription"]({tag: renameSource.name})}
                </Dialog.Description>
            {/if}
        </Dialog.Header>

        <form id="admin-rename-tag-form" class="space-y-4 py-2" onsubmit={handleRenameSubmit}>
            <div class="space-y-1.5">
                <Label for="rename-tag-input">{m["admin.tags.newNameLabel"]()}</Label>
                <Input
                    id="rename-tag-input"
                    bind:value={renameTarget}
                    maxlength={MAX_TAG_LENGTH}
                    placeholder={m["admin.tags.newNamePlaceholder"]()}
                    required
                />
            </div>

            {#if mergeExistingTarget}
                <p class="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground">
                    {m["admin.tags.mergeNotice"]({target: mergeExistingTarget})}
                </p>
            {/if}

            {#if renameSuggestions.length > 0}
                <div class="flex flex-wrap gap-1.5">
                    {#each renameSuggestions as suggestion (suggestion)}
                        <button
                            type="button"
                            class="rounded-full border border-border bg-background px-2.5 py-1 text-xs transition hover:bg-accent dark:bg-input/20 dark:hover:bg-input/40"
                            onclick={() => renameTarget = suggestion}
                        >
                            {suggestion}
                        </button>
                    {/each}
                </div>
            {/if}
        </form>

        <Dialog.Footer class="gap-2">
            <Dialog.Close>
                {#snippet child({props})}
                    <Button {...props} variant="outline">{m["actions.cancel"]()}</Button>
                {/snippet}
            </Dialog.Close>
            <Button
                type="submit"
                form="admin-rename-tag-form"
                disabled={isRenaming || !cleanTagName(renameTarget)}
            >
                {#if isRenaming}
                    <Loader2 class="mr-2 size-4 animate-spin"/>
                {/if}
                {m["actions.save"]()}
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteDialogOpen}>
    <Dialog.Content class="sm:max-w-[420px]">
        <Dialog.Header>
            <Dialog.Title class="text-destructive">{m["admin.tags.deleteTitle"]()}</Dialog.Title>
            {#if deleteTarget}
                <Dialog.Description>
                    {m["admin.tags.deleteDescription"]({tag: deleteTarget.name, count: deleteTarget.count})}
                </Dialog.Description>
            {/if}
        </Dialog.Header>
        <Dialog.Footer class="gap-2">
            <Dialog.Close>
                {#snippet child({props})}
                    <Button {...props} variant="outline">{m["actions.cancel"]()}</Button>
                {/snippet}
            </Dialog.Close>
            <Button
                type="button"
                variant="destructive"
                disabled={isDeleting}
                onclick={handleDeleteConfirm}
            >
                {#if isDeleting}
                    <Loader2 class="mr-2 size-4 animate-spin"/>
                {/if}
                {m["actions.delete"]()}
            </Button>
        </Dialog.Footer>
    </Dialog.Content>
</Dialog.Root>
