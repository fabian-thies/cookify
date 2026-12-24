<script lang="ts">
    import {ChevronRight, FolderOpen} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import RecipeImage from "$lib/components/recipe/widgets/RecipeImage.svelte";

    interface Props {
        collectionId: number;
        title: string;
        images: string[];
        recipeCount: number;
    }
    const {collectionId, title, images, recipeCount}: Props = $props();
    const photos = $derived([...new Set(images.filter(Boolean))].slice(0, 3));
</script>

<a
    class="group flex h-full min-w-0 overflow-hidden rounded-2xl border bg-card transition-colors hover:border-primary/60 hover:bg-accent/40 sm:flex-col"
    data-list-item={collectionId}
    href="/collection/{collectionId}"
>
    <div class="grid min-h-24 w-[30%] shrink-0 grid-cols-1 gap-0.5 overflow-hidden bg-muted sm:aspect-video sm:w-full
        {photos.length > 1 ? 'sm:grid-cols-[1.65fr_1fr]' : ''} {photos.length === 3 ? 'sm:grid-rows-2' : ''}">
        {#each photos as image, index}
            <div class="relative min-h-0 min-w-0 overflow-hidden {index ? 'hidden sm:block' : photos.length === 3 ? 'sm:row-span-2' : ''}">
                <RecipeImage {image} class="absolute inset-0 transition-transform duration-300 motion-safe:group-hover:scale-105"
                    sizes="(min-width: 1280px) 390px, (min-width: 640px) 50vw, 30vw"/>
            </div>
        {:else}
            <div class="grid place-content-center text-muted-foreground"><FolderOpen class="size-7" aria-hidden="true"/></div>
        {/each}
    </div>
    <div class="flex min-w-0 flex-1 items-center justify-between gap-2 p-3 sm:gap-4 sm:p-5">
        <div class="min-w-0">
            <h2 class="font-semibold leading-snug tracking-tight sm:text-lg">{title}</h2>
            <p class="mt-1 text-sm text-muted-foreground">{m["collection.amount"]({count: recipeCount})}</p>
        </div>
        <ChevronRight class="size-5 shrink-0 text-muted-foreground transition-transform group-hover:text-primary motion-safe:group-hover:translate-x-0.5" aria-hidden="true"/>
    </div>
</a>
