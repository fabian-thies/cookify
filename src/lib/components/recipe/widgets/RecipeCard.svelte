<script lang="ts">
    import {m} from "$lib/paraglide/messages";
    import {Badge} from "$lib/components/ui/badge";
    import {Clock, LockKeyhole, Star, Users} from "lucide-svelte";
    import {type Difficulty, difficultyLabels} from "$lib/types/recipe";
    import RecipeImage from "./RecipeImage.svelte";

    type Props = {
        id: number;
        title: string;
        description: string;
        image: string;
        servings: number;
        cookingTime: number;
        rating?: number;
        difficulty: Difficulty;
        tags?: string[];
        visibility?: "public" | "private";
        compact?: boolean;
        headingLevel?: 2 | 3;
    };
    let {id, title, description, image, servings, cookingTime, rating, difficulty,
        tags = [], visibility, compact = false, headingLevel = 3}: Props = $props();

    const displayTags = $derived.by(() => {
        const unique = new Map<string, string>();
        for (const raw of tags) {
            const tag = raw.trim();
            if (tag && !unique.has(tag.toLowerCase())) unique.set(tag.toLowerCase(), tag);
        }
        return [...unique.values()];
    });
    const glass = "border-transparent bg-black/70 px-2 py-0.5 text-xs leading-[1.125rem] text-white backdrop-blur-md";
</script>

{#snippet tagBadges(onPhoto: boolean)}
    {@const count = !onPhoto && displayTags.slice(0, 2).join("").length > 15 ? 1 : 2}
    {#each displayTags.slice(0, count) as tag}
        <Badge
            class={"min-w-0 shrink px-2 py-0.5 leading-[1.125rem] " + (onPhoto ? glass : "bg-accent text-muted-foreground")}
            variant="secondary"
        >
            <span class="truncate" title={tag}>{tag}</span>
        </Badge>
    {/each}
    {#if displayTags.length > count}
        <Badge class={onPhoto ? glass : "px-1.5 py-0.5 leading-[1.125rem] text-muted-foreground"} variant="secondary">
            +{displayTags.length - count}
        </Badge>
    {/if}
{/snippet}

<a
    class="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/60 hover:bg-accent/40 active:bg-accent"
    class:compact
    data-list-item={id}
    href="/recipe/{id}"
>
    <div class="photo relative aspect-[3/2] w-full shrink-0 overflow-hidden bg-muted">
        <RecipeImage
            {image}
            class="absolute inset-0 transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
            sizes={`(min-width: 1280px) 300px, (min-width: 1024px) 33vw, (min-width: ${compact ? 640 : 512}px) 50vw, ${compact ? "35vw" : "90vw"}`}
        />
        {#if difficulty}
            <Badge class={"difficulty absolute right-2.5 top-2.5 " + glass} variant="secondary">
                {difficultyLabels[difficulty] ?? difficulty}
            </Badge>
        {/if}
        {#if displayTags.length}
            <div class="photo-tags pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-1.5 bg-gradient-to-t from-black/50 to-transparent p-2.5 pt-6">
                {@render tagBadges(true)}
            </div>
        {/if}
    </div>

    <div class="details flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        <div class="flex min-w-0 items-start gap-1">
            {#if visibility === "private"}
                <span class="sr-only">{m["recipe.form.details.visibility.options.private"]()}</span>
                <LockKeyhole class="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true"/>
            {/if}
            <svelte:element this={headingLevel === 2 ? "h2" : "h3"}
                            class="line-clamp-2 min-w-0 text-base font-semibold leading-snug tracking-tight">
                {title}
            </svelte:element>
        </div>
        {#if description}
            <p class="description line-clamp-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        {/if}
        {#if compact && displayTags.length}
            <div class="flex min-w-0 items-center gap-1 max-[20rem]:hidden sm:hidden">{@render tagBadges(false)}</div>
        {/if}
        <div class="metadata mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs font-medium text-muted-foreground">
            {#if cookingTime != null}
                <span class="inline-flex items-center gap-1.5 wrap-anywhere">
                    <Clock class="size-3.5 shrink-0 text-primary" aria-hidden="true"/>
                    {m["recipe.common.duration"]({count: cookingTime})}
                </span>
            {/if}
            {#if servings != null}
                <span class="inline-flex items-center gap-1.5 wrap-anywhere">
                    <Users class="size-3.5 shrink-0 text-primary" aria-hidden="true"/>
                    {m["recipe.common.servingsCount"]({count: servings})}
                </span>
            {/if}
            {#if rating != null}
                <span class="ml-auto flex items-center gap-1 text-foreground">
                    <Star class="size-3.5 text-primary" fill="currentColor" aria-hidden="true"/>
                    {rating}
                </span>
            {/if}
        </div>
    </div>
</a>

<style>
    /* In landscape keep the recipe and its controls in the same viewport. */
    @media (min-width: 32rem) and (max-height: 30rem) {
        .photo { max-height: clamp(6.25rem, 34svh, 10.25rem); }
        .description { display: none; }
        .details { padding: 0.75rem; gap: 0.25rem; }
        .metadata { padding-top: 0.25rem; }
    }

    @media (min-width: 20rem) and (max-width: 39.999rem) {
        .compact { flex-direction: row; }
        .compact .photo {
            width: clamp(6.25rem, 31vw, 10.25rem);
            aspect-ratio: auto;
            min-height: 7.5rem;
            max-height: none;
        }
        .compact :global(.difficulty) {
            top: auto;
            bottom: 0.5rem;
            right: auto;
            left: 0.5rem;
        }
        .compact .photo-tags,
        .compact .description { display: none; }
        .compact .details { padding: 0.75rem; gap: 0.5rem; }
        .compact .metadata { padding-top: 0.125rem; gap: 0.25rem 0.625rem; }
    }
</style>
