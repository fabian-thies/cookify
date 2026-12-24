<script lang="ts">
    import {createListPosition} from "$lib/list-position";
    import {SvelteSet} from "svelte/reactivity";
    import {page} from "$app/state";
    import {goto} from "$app/navigation";
    import {ChevronLeft, ListChecks, Plus, Trash2} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import CollectionTitleDialog from "$lib/components/collection/CollectionTitleDialog.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import RecipeList from "$lib/components/recipe/widgets/RecipeList.svelte";
    import RecipePicker from "$lib/components/recipe/widgets/RecipePicker.svelte";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Spinner} from "$lib/components/ui/spinner";
    import {deleteCollection, getCollectionRecipes, setCollectionRecipe, setCollectionTitle} from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";
    import type {Recipe} from "$lib/server/db/recipe";
    import type {PageProps} from "./$types";

    const position = createListPosition();
    export const snapshot = position.snapshot;

    const {data}: PageProps = $props();
    const collectionId = $derived(Number(page.params.id));
    let collection = $state<Awaited<ReturnType<typeof getCollectionRecipes>>>();
    let failed = $state(false);
    let pickerOpen = $state(false);
    let deleteOpen = $state(false);
    let deleting = $state(false);
    let deleteFailed = $state(false);
    let saveError = $state("");
    let pickerTitle = $state<HTMLElement | null>(null);
    const pending = new SvelteSet<number>();

    async function load(id: number) {
        failed = false;
        collection = undefined;
        try {
            const result = await getCollectionRecipes({collectionId: id}).run();
            if (id === collectionId) {
                collection = result;
                void position.resume();
            }
        } catch {
            if (id === collectionId) failed = true;
        }
    }

    $effect(() => {
        const id = collectionId;
        deleteOpen = false;
        pickerOpen = false;
        queueMicrotask(() => load(id));
    });

    async function rename(title: string) {
        const current = collection;
        const result = await setCollectionTitle({collectionId, title});
        if (!current || current !== collection) return;
        current.collectionTitle = result.title;
        toast.success(m["collection.renamed"]());
    }

    async function remove() {
        if (deleting) return;
        deleting = true;
        deleteFailed = false;
        try {
            const id = collectionId;
            await deleteCollection({collectionId: id});
            if (id !== collectionId) return;
            deleteOpen = false;
            toast.success(m["collection.deleted"]());
            await goto("/collection", {replaceState: true});
        } catch {
            deleteFailed = true;
        } finally {
            deleting = false;
        }
    }

    async function toggle(recipe: Recipe) {
        const current = collection;
        if (!current || pending.has(recipe.id)) return;
        pending.add(recipe.id);
        saveError = "";
        const included = !current.recipes.some(item => item.id === recipe.id);
        try {
            const result = await setCollectionRecipe({collectionId, recipeId: recipe.id, included});
            if (current !== collection) return;
            current.recipes = result.isInCollection
                ? [recipe, ...current.recipes]
                : current.recipes.filter(item => item.id !== recipe.id);
        } catch {
            if (current === collection) saveError = m["collection.saveFailed"]({title: recipe.title});
        } finally {
            pending.delete(recipe.id);
        }
    }
</script>

<svelte:head>
    <title>{collection?.collectionTitle ?? m["nav.collection"]()} · Cookify</title>
</svelte:head>

<div class="flex flex-col gap-3">
    <a class="-ml-2 flex min-h-11 w-fit items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground" href="/collection">
        <ChevronLeft class="size-4" aria-hidden="true"/>
        {m["nav.collection"]()}
    </a>

    {#if failed}
        <h1 class="page-title">{m["nav.collection"]()}</h1>
        <ErrorState message={m["actions.loadCollectionError"]()} onRetry={() => load(collectionId)}/>
    {:else if !collection}
        <p role="status" class="py-12 text-center text-muted-foreground">{m.loading()}</p>
    {:else}
        <RecipeList userId={data.user.id} recipes={collection.recipes} title={collection.collectionTitle}
                    showFilters={false} emptyMessage={m["collection.empty"]()} emptyHint={m["collection.emptyHint"]()} emptyHref="">
            {#snippet actions()}
                {#if collection && collection.userId === data.user.id}
                    {@const count = collection.recipes.length}
                    <div class="flex max-w-full items-center gap-2">
                        <Dialog.Root open={pickerOpen} onOpenChange={open => {
                            if (pending.size) return;
                            pickerOpen = open;
                            saveError = "";
                        }}>
                            <Dialog.Trigger class={buttonVariants({class: "min-h-11 max-[375px]:px-2 max-[375px]:text-xs"})}>
                                {#if count}<ListChecks aria-hidden="true"/>{:else}<Plus aria-hidden="true"/>{/if}
                                {count ? m["collection.manage"]() : m["collection.add"]()}
                            </Dialog.Trigger>
                            <Dialog.Content class="grid-rows-[auto_minmax(8rem,1fr)_auto] gap-3 sm:max-w-xl"
                                            showCloseButton={!pending.size}
                                            onOpenAutoFocus={event => {
                                                if (window.matchMedia("(pointer: coarse)").matches) {
                                                    event.preventDefault();
                                                    pickerTitle?.focus();
                                                }
                                            }}>
                                <Dialog.Header>
                                    <Dialog.Title tabindex={-1} bind:ref={pickerTitle} class="outline-none">{m["collection.manage"]()}</Dialog.Title>
                                    <Dialog.Description>{m["collection.manageHint"]()}</Dialog.Description>
                                </Dialog.Header>
                                <div class="-mx-1.5 min-h-0 overflow-y-auto p-1.5">
                                    <RecipePicker userId={data.user.id} selection={collection.recipes} {pending} onSelect={toggle}/>
                                </div>
                                <div class="space-y-2 border-t pt-3">
                                    {#if saveError}<p role="alert" class="text-sm text-destructive">{saveError}</p>{/if}
                                    <div class="flex items-center justify-between gap-2">
                                        <span role="status" class="text-sm text-muted-foreground">{m["collection.amount"]({count})}</span>
                                        <Dialog.Close disabled={!!pending.size} class={buttonVariants({class: "min-h-11"})}>
                                            {m["collection.done"]()}
                                        </Dialog.Close>
                                    </div>
                                </div>
                            </Dialog.Content>
                        </Dialog.Root>
                        <CollectionTitleDialog title={collection.collectionTitle} onSave={rename}/>
                        <Dialog.Root open={deleteOpen} onOpenChange={open => {
                            if (!deleting) deleteOpen = open;
                            deleteFailed = false;
                        }}>
                            <Dialog.Trigger aria-label={m["collection.deleteDialog.title"]()} title={m["collection.deleteDialog.title"]()}
                                class={buttonVariants({variant: "outline", size: "icon", class: "size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"})}>
                                <Trash2 aria-hidden="true"/>
                            </Dialog.Trigger>
                            <Dialog.Content showCloseButton={!deleting}>
                                <Dialog.Header>
                                    <Dialog.Title>{m["collection.deleteDialog.title"]()}</Dialog.Title>
                                    <Dialog.Description>{m["collection.confirmDelete"]({title: collection.collectionTitle})}</Dialog.Description>
                                </Dialog.Header>
                                {#if deleteFailed}<p role="alert" class="text-sm text-destructive">{m["actions.error"]()}</p>{/if}
                                <Dialog.Footer>
                                    <Dialog.Close disabled={deleting} class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                                    <Button disabled={deleting} variant="destructive" onclick={remove} aria-busy={deleting}>
                                        {#if deleting}<Spinner aria-hidden="true"/>{/if}
                                        {m["collection.deleteDialog.confirm"]()}
                                    </Button>
                                </Dialog.Footer>
                            </Dialog.Content>
                        </Dialog.Root>
                    </div>
                {/if}
            {/snippet}
        </RecipeList>
    {/if}
</div>
