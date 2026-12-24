<script lang="ts">
    import {ChevronRight, Shuffle} from "lucide-svelte";
    import {Button} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import RecipeCard from "./RecipeCard.svelte";
    import RecipeCardSkeleton from "./RecipeCardSkeleton.svelte";
    import * as Carousel from "$lib/components/ui/carousel";
    import type {Recipe} from "$lib/server/db/recipe";
    import {m} from "$lib/paraglide/messages";
    import {cn} from "$lib/utils";

    const {class: className, title, recipes, href, onShuffle, shuffling = false, loading = false}: {
        title: string;
        class?: string;
        recipes: Recipe[];
        loading?: boolean;
        href?: string;
        onShuffle?: () => void;
        shuffling?: boolean;
    } = $props();

    const id = $props.id();
</script>

<Carousel.Root
    class={cn("min-w-0 w-full", className)}
    aria-labelledby={id}
    aria-roledescription={m["carousel.region"]()}
    opts={{align: "start", loop: recipes.length > 4, breakpoints: {"(prefers-reduced-motion: reduce)": {duration: 0}}}}
>
    <div class="mb-3 flex min-h-11 items-center justify-between gap-2 sm:mb-4">
        <h2 {id} class="min-w-0 section-title">
            {#if href}
                <a {href} class="inline-flex min-h-11 items-center gap-1 rounded-lg hover:text-primary">
                    {title}
                    <ChevronRight class="size-5 shrink-0 text-primary" aria-hidden="true"/>
                </a>
            {:else}
                {title}
            {/if}
        </h2>
        {#if !loading && recipes.length > 1}
            <div class="flex shrink-0 gap-2">
                {#if onShuffle}
                    <Button class="size-11 rounded-full" size="icon" variant="outline"
                            title={m["carousel.shuffle"]()} aria-label={m["carousel.shuffle"]()}
                            aria-busy={shuffling} aria-disabled={shuffling} onclick={onShuffle}>
                        {#if shuffling}<Spinner aria-hidden="true"/>{:else}<Shuffle aria-hidden="true"/>{/if}
                    </Button>
                {/if}
                <div class="flex gap-2 [&:not(:has([aria-disabled=false]))]:hidden">
                    <Carousel.Previous class="static size-11 translate-y-0 rounded-full"/>
                    <Carousel.Next class="static size-11 translate-y-0 rounded-full"/>
                </div>
            </div>
        {/if}
    </div>

    {#if loading}
        <div class="grid grid-cols-1 gap-4 min-[32rem]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" role="status">
            <span class="sr-only">{m.loading()}</span>
            {#each Array(4) as _, i}
                <div class={["", "hidden min-[32rem]:block", "hidden lg:block", "hidden xl:block"][i]}><RecipeCardSkeleton/></div>
            {/each}
        </div>
    {:else if recipes.length}
        <Carousel.Content>
            {#each recipes as recipe, index (recipe.id)}
                <Carousel.Item
                    class="basis-[88%] only:basis-full min-[32rem]:basis-1/2 lg:basis-1/3 xl:basis-1/4"
                    aria-label={m["carousel.position"]({position: index + 1, count: recipes.length})}
                    aria-roledescription={m["carousel.slide"]()}
                >
                    <RecipeCard {...recipe}/>
                </Carousel.Item>
            {/each}
        </Carousel.Content>
    {:else}
        <p class="py-8 text-center text-sm text-muted-foreground">{m["recipe.list.noRecipes"]()}</p>
    {/if}
</Carousel.Root>
