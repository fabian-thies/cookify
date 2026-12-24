<script lang="ts">
    import {onMount, tick} from "svelte";
    import {Plus} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import {Checkbox} from "$lib/components/ui/checkbox";
    import {Input} from "$lib/components/ui/input";
    import {Label} from "$lib/components/ui/label";
    import {Spinner} from "$lib/components/ui/spinner";
    import {createCollection, getCollectionsForRecipe, toggleRecipeInCollection} from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";

    type Collection = {id: number; title: string; isInCollection: boolean; saving?: boolean};

    let collections = $state<Collection[]>([]);
    let list = $state<HTMLUListElement>();
    let loading = $state(true);
    let loadFailed = $state(false);
    let saveFailed = $state(false);
    let creating = $state(false);
    let title = $state("");

    async function load() {
        loading = true;
        loadFailed = false;
        try {
            collections = await getCollectionsForRecipe().run();
        } catch {
            loadFailed = true;
        } finally {
            loading = false;
        }
    }

    onMount(() => queueMicrotask(load));

    async function toggle(collection: Collection, checked: boolean) {
        collection.saving = true;
        saveFailed = false;
        try {
            const result = await toggleRecipeInCollection({collectionId: collection.id});
            collection.isInCollection = result.isInCollection;
        } catch {
            collection.isInCollection = !checked;
            saveFailed = true;
        } finally {
            collection.saving = false;
        }
    }

    async function create(event: SubmitEvent) {
        event.preventDefault();
        if (creating || !title.trim()) return;
        creating = true;
        saveFailed = false;
        try {
            const created = await createCollection({title: title.trim()});
            collections.unshift({...created, isInCollection: true});
            title = "";
            await tick();
            if (list) list.scrollTop = 0;
            toast.success(m["collection.created"]());
        } catch {
            saveFailed = true;
        } finally {
            creating = false;
        }
    }
</script>

<Dialog.Header>
    <Dialog.Title>{m["actions.collections"]()}</Dialog.Title>
    <Dialog.Description>{m["recipe.view.collectionHint"]()}</Dialog.Description>
</Dialog.Header>

{#if loading}
    <div role="status" class="flex justify-center py-4">
        <Spinner aria-hidden="true"/>
        <span class="sr-only">{m.loading()}</span>
    </div>
{:else if loadFailed}
    <p role="alert" class="text-sm text-destructive">{m["actions.error"]()}</p>
    <Button variant="outline" onclick={load}>{m["actions.retry"]()}</Button>
{:else}
    {#if collections.length}
        <ul bind:this={list} class="max-h-[40dvh] divide-y divide-border/60 overflow-y-auto overscroll-contain rounded-xl border p-1 scrollbar-thin">
            {#each collections as collection (collection.id)}
                <li class="rounded-lg hover:bg-accent/70">
                    <Label class="min-h-11 cursor-pointer gap-3 px-3 py-2 leading-snug" for="collection-{collection.id}">
                        <Checkbox
                            id="collection-{collection.id}"
                            class="size-5"
                            bind:checked={collection.isInCollection}
                            readonly={!!collection.saving}
                            aria-busy={!!collection.saving}
                            onCheckedChange={(checked) => toggle(collection, checked)}
                        />
                        <span class="min-w-0 flex-1 wrap-anywhere">{collection.title}</span>
                        {#if collection.saving}<Spinner aria-label={m.loading()}/>{/if}
                    </Label>
                </li>
            {/each}
        </ul>
    {:else}
        <p class="text-sm text-muted-foreground">{m["actions.noCollectionsAvailable"]()}</p>
    {/if}

    <form class="grid min-w-0 grid-cols-1 gap-2" onsubmit={create}>
        <Label for="new-collection-title">{m["actions.newCollection"]()}</Label>
        <div class="flex min-w-0 gap-2">
            <Input
                bind:value={title}
                id="new-collection-title"
                maxlength={100}
                placeholder={m["collection.namePlaceholder"]()}
                readonly={creating}
                required
            />
            <Button disabled={creating || !title.trim()} aria-busy={creating}
                    aria-label={m["collection.create"]()} title={m["collection.create"]()} type="submit">
                {#if creating}<Spinner aria-hidden="true"/>{:else}<Plus class="size-4"/>{/if}
                <span class="hidden sm:inline">{m["collection.create"]()}</span>
            </Button>
        </div>
        {#if saveFailed}
            <p role="alert" class="text-sm text-destructive">{m["actions.error"]()}</p>
        {/if}
    </form>
{/if}
<Dialog.Footer>
    <Dialog.Close class={buttonVariants({variant: "outline"})}>{m["actions.close"]()}</Dialog.Close>
</Dialog.Footer>
