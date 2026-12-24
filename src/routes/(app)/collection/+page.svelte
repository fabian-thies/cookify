<script lang="ts">
    import {createListPosition, listSearch} from "$lib/list-position";
    import {onMount} from "svelte";
    import {goto} from "$app/navigation";
    import {FolderPlus} from "lucide-svelte";
    import SearchField from "$lib/components/SearchField.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import CollectionCard from "$lib/components/collection/CollectionCard.svelte";
    import CollectionCardSkeleton from "$lib/components/collection/CollectionCardSkeleton.svelte";
    import CollectionTitleDialog from "$lib/components/collection/CollectionTitleDialog.svelte";
    import {createCollection, getCollections} from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";

    const position = createListPosition();
    export const snapshot = position.snapshot;

    let collections = $state<Awaited<ReturnType<typeof getCollections>>>([]);
    const term = $derived(listSearch.value.trim().toLowerCase());
    const visible = $derived(term ? collections.filter(item => item.title.toLowerCase().includes(term)) : collections);
    let loading = $state(true);
    let failed = $state(false);
    const grid = "grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3";

    async function load() {
        loading = true;
        failed = false;
        try {
            collections = await getCollections().run();
        } catch {
            failed = true;
        } finally {
            loading = false;
            if (!failed) void position.resume();
        }
    }

    async function create(title: string) {
        const created = await createCollection({title});
        await goto("/collection/" + created.id);
    }

    onMount(() => queueMicrotask(load));
</script>

<svelte:head>
    <title>{m["nav.collection"]()} · Cookify</title>
</svelte:head>

<div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="page-title">{m["nav.collection"]()}</h1>
        {#if !loading && (collections.length > 0 || failed)}
            <CollectionTitleDialog onSave={create}/>
        {/if}
    </header>

    {#if loading}
        <div class={grid} role="status">
            <span class="sr-only">{m.loading()}</span>
            {#each Array(6) as _}<CollectionCardSkeleton/>{/each}
        </div>
    {:else if failed}
        <ErrorState message={m["actions.loadCollectionError"]()} onRetry={load}/>
    {:else if !collections.length}
        <div class="flex flex-col items-center gap-3 rounded-xl border border-dashed px-5 py-12 text-center">
            <FolderPlus class="size-8 text-muted-foreground" aria-hidden="true"/>
            <p class="font-medium">{m["collection.noCollections"]()}</p>
            <p class="mb-1 max-w-md text-sm leading-relaxed text-muted-foreground">{m["collection.description"]()}</p>
            <CollectionTitleDialog onSave={create}/>
        </div>
    {:else}
        {#if collections.length > 6 || listSearch.value}
            <div class="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
                <div class="w-full max-w-xl">
                    <SearchField bind:value={listSearch.value} maxLength={100} label={m["collection.search"]()}/>
                </div>
                <p role="status" class="shrink-0 text-sm text-muted-foreground empty:hidden">
                    {#if term}
                        {visible.length ? m["collection.results"]({count: visible.length}) : m["collection.noResults"]()}
                    {/if}
                </p>
            </div>
        {/if}
        <div class={grid}>
            {#each visible as {title, recipeCount, id, thumbnails} (id)}
                <CollectionCard images={thumbnails} collectionId={id} {recipeCount} {title}/>
            {/each}
        </div>
    {/if}
</div>
