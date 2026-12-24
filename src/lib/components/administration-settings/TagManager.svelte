<script lang="ts">
    import {onMount, tick} from "svelte";
    import {Loader2, Pencil, Tags, Trash2} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import SearchField from "$lib/components/SearchField.svelte";
    import {Button} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Input} from "$lib/components/ui/input";
    import {Label} from "$lib/components/ui/label";
    import {deleteTag, getAdminTags, renameTag} from "$lib/functions/tag.remote";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import type {AdminTagSummary} from "$lib/server/db/tags";
    import {cleanTagName, getStandardTags, MAX_TAG_LENGTH, tagKey} from "$lib/tags";

    let tags = $state<AdminTagSummary[]>([]);
    let loading = $state(true);
    let loadError = $state(false);
    let search = $state("");
    let input = $state<HTMLInputElement>();
    let mode = $state("all");
    let source = $state<AdminTagSummary>();
    let target = $state("");
    let removing = $state(false);
    let open = $state(false);
    let busy = $state(false);
    let failed = $state(false);
    let origin: HTMLButtonElement | undefined;

    const filters = $derived([
        {key: "all", label: m["admin.tags.filterAll"](), count: tags.length},
        {key: "custom", label: m["admin.tags.filterCustom"](), count: tags.filter(tag => !tag.isStandard).length},
        {key: "variants", label: m["admin.tags.filterVariants"](), count: tags.filter(tag => tag.variants.length > 1).length}
    ]);
    const filtered = $derived.by(() => {
        const query = tagKey(search);
        return tags.filter(tag => {
            if (mode === "custom" && tag.isStandard) return false;
            if (mode === "variants" && tag.variants.length <= 1) return false;
            return !query || tagKey(tag.name).includes(query) || tag.variants.some(v => tagKey(v).includes(query));
        });
    });

    const clean = $derived(cleanTagName(target));
    const sameName = $derived(clean === source?.name);
    const canSubmit = $derived(source && (removing || (clean && (!sameName || source.variants.length > 1))));
    const merge = $derived(clean && tagKey(clean) !== tagKey(source?.name ?? "")
        ? tags.find(tag => tagKey(tag.name) === tagKey(clean)) : undefined);
    const suggestions = $derived.by(() => {
        if (!open || removing || !source) return [];
        const byKey = new Map<string, string>();
        for (const name of getStandardTags(getLocale())) byKey.set(tagKey(name), name);
        for (const tag of tags) byKey.set(tagKey(tag.name), tag.name);
        byKey.delete(tagKey(source.name));
        const query = tagKey(target);
        return Array.from(byKey.entries())
            .filter(([key]) => key !== query && key.includes(query))
            .slice(0, 6).map(([, name]) => name);
    });

    async function load() {
        if (!open) loading = true;
        loadError = false;
        try {
            tags = await getAdminTags().run();
            if (mode === "variants" && !tags.some(tag => tag.variants.length > 1)) mode = "all";
        } catch {
            loadError = true;
        } finally {
            loading = false;
        }
    }

    onMount(() => queueMicrotask(load));

    function edit(button: HTMLButtonElement, tag: AdminTagSummary, remove = false) {
        toast.dismiss("admin-tag");
        origin = button;
        source = tag;
        target = tag.name;
        removing = remove;
        failed = false;
        open = true;
    }

    async function save(event: SubmitEvent) {
        event.preventDefault();
        if (!source || busy || !canSubmit) return;
        busy = true;
        failed = false;
        try {
            if (removing) await deleteTag({name: source.name});
            else await renameTag({fromName: source.name, toName: clean});
            await load();
            toast.success(removing ? m["admin.tags.deletedSuccess"]() : m["admin.tags.renamedSuccess"](), {id: "admin-tag"});
            await tick();
            open = false;
        } catch {
            failed = true;
        } finally {
            busy = false;
        }
    }
</script>

<section class="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-3.5 sm:p-5 lg:p-6">
    <div class="space-y-1">
        <h2 class="section-title flex items-center gap-2.5">
            <Tags class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["admin.tags.title"]()}
        </h2>
        <p class="max-w-prose text-sm leading-relaxed text-muted-foreground">{m["admin.tags.description"]()}</p>
    </div>

    <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div class="md:w-full md:max-w-sm">
            <SearchField bind:ref={input} bind:value={search} label={m["admin.tags.searchPlaceholder"]()}/>
        </div>
        {#if !loadError && !loading}
            <div class="flex flex-wrap gap-1.5">
                {#each filters as filter}
                    {#if filter.key !== "variants" || filter.count}
                        <Button size="sm" variant={mode === filter.key ? "default" : "outline"}
                                class="max-sm:grow" aria-pressed={mode === filter.key} onclick={() => mode = filter.key}>
                            {filter.label} ({filter.count})
                        </Button>
                    {/if}
                {/each}
            </div>
        {/if}
    </div>

    {#if loading}
        <p role="status" class="py-8 text-center text-sm text-muted-foreground">{m.loading()}</p>
    {:else if loadError}
        <ErrorState message={m["admin.tags.loadError"]()} onRetry={load}/>
    {:else if !filtered.length}
        <div class="space-y-3 rounded-xl border border-dashed py-8 text-center">
            <p role="status" class="text-sm text-muted-foreground">{m["admin.tags.empty"]()}</p>
            {#if search || mode !== "all"}
                <Button variant="outline" onclick={() => {search = ""; mode = "all"; input?.focus();}}>
                    {m["admin.tags.reset"]()}
                </Button>
            {/if}
        </div>
    {:else}
        <p role="status" class="sr-only">{m["admin.tags.count"]({count: filtered.length})}</p>
        <ul class="divide-y border-y">
            {#each filtered as tag (tagKey(tag.name))}
                <li class="flex items-center justify-between gap-2 py-3">
                    <div class="min-w-0 space-y-1.5 wrap-anywhere">
                        <p class="text-sm font-semibold">{tag.name}</p>
                        <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span class="rounded-md bg-muted px-1.5 py-0.5">
                                {tag.isStandard ? m["admin.tags.standardBadge"]() : m["admin.tags.customBadge"]()}
                            </span>
                            {m["admin.tags.recipeCount"]({count: tag.count})}
                        </p>
                        {#if tag.variants.length > 1}
                            <p class="text-xs leading-relaxed text-primary">
                                {m["admin.tags.variantsLabel"]({variants: tag.variants.join(", ")})}
                            </p>
                        {/if}
                    </div>
                    <div class="flex shrink-0 items-center gap-1">
                        <Button variant="ghost" class="size-11 p-0 sm:w-auto sm:px-3"
                                aria-label={m["admin.tags.rename"]() + " · " + tag.name} title={m["admin.tags.rename"]()}
                                onclick={event => edit(event.currentTarget as HTMLButtonElement, tag)}>
                            <Pencil aria-hidden="true"/>
                            <span class="hidden sm:inline">{m["admin.tags.edit"]()}</span>
                        </Button>
                        <Button variant="ghost" size="icon" class="size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                aria-label={m["actions.delete"]() + " · " + tag.name} title={m["actions.delete"]()}
                                onclick={event => edit(event.currentTarget as HTMLButtonElement, tag, true)}>
                            <Trash2 aria-hidden="true"/>
                        </Button>
                    </div>
                </li>
            {/each}
        </ul>
    {/if}
</section>

<Dialog.Root bind:open>
    <Dialog.Content showCloseButton={!busy}
        onEscapeKeydown={event => {if (busy) event.preventDefault();}}
        onInteractOutside={event => {if (busy) event.preventDefault();}}
        onCloseAutoFocus={event => {event.preventDefault(); (origin?.isConnected ? origin : input)?.focus();}}>
        {#if source}
            <Dialog.Header>
                <Dialog.Title>{removing ? m["admin.tags.deleteTitle"]() : m["admin.tags.renameTitle"]()}</Dialog.Title>
                <Dialog.Description class="wrap-anywhere">
                    {removing ? m["admin.tags.deleteDescription"]({tag: source.name}) : m["admin.tags.renameDescription"]({tag: source.name})}
                    <span class="mt-1 block font-medium text-foreground">{m["admin.tags.recipeCount"]({count: source.count})}</span>
                </Dialog.Description>
            </Dialog.Header>
            <form class="grid min-w-0 grid-cols-1 gap-4" onsubmit={save}>
                {#if !removing}
                    <div class="space-y-2">
                        <Label for="rename-tag-input">{m["admin.tags.newNameLabel"]()}</Label>
                        <Input id="rename-tag-input" bind:value={target} maxlength={MAX_TAG_LENGTH} required
                               placeholder={m["admin.tags.newNamePlaceholder"]()} disabled={busy} oninput={() => failed = false}/>
                        {#if source.variants.length > 1}
                            <p class="text-sm wrap-anywhere text-muted-foreground">
                                {m["admin.tags.variantsLabel"]({variants: source.variants.join(", ")})}
                            </p>
                        {/if}
                    </div>
                    {#if merge}
                        <p role="status" class="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm wrap-anywhere">
                            {m["admin.tags.mergeNotice"]({target: merge.name})}
                        </p>
                    {/if}
                    {#if suggestions.length > 0}
                        <div class="space-y-2">
                            <p class="text-xs text-muted-foreground">{m["admin.tags.suggestions"]()}</p>
                            <div class="flex flex-wrap gap-1.5">
                                {#each suggestions as suggestion}
                                    <Button type="button" size="sm" variant="outline" class="max-w-full rounded-full wrap-anywhere"
                                            disabled={busy} onclick={() => {target = suggestion; failed = false;}}>
                                        {suggestion}
                                    </Button>
                                {/each}
                            </div>
                        </div>
                    {/if}
                {/if}
                {#if failed}<p role="alert" class="text-sm text-destructive">{m["actions.error"]()}</p>{/if}
                <Dialog.Footer>
                    <Button type="button" variant="outline" disabled={busy} onclick={() => open = false}>{m["actions.cancel"]()}</Button>
                    <Button type="submit" variant={removing ? "destructive" : "default"} disabled={busy || !canSubmit}>
                        {#if busy}<Loader2 class="animate-spin" aria-hidden="true"/>{/if}
                        {removing ? m["actions.delete"]() : merge ? m["admin.tags.merge"]() :
                            sameName && source.variants.length > 1 ? m["admin.tags.unify"]() : m["actions.save"]()}
                    </Button>
                </Dialog.Footer>
            </form>
        {/if}
    </Dialog.Content>
</Dialog.Root>
