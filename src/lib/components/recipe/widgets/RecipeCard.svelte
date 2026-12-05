<script lang="ts">
    import {m} from "$lib/paraglide/messages";
    import {Badge} from "$lib/components/ui/badge";
    import {Clock, Star, UserRound, UtensilsCrossed} from "lucide-svelte";
    import {type Difficulty, difficultyLabels} from "$lib/types/recipe";
    import {imageVariantUrl, isUploadedImage} from "$lib/images";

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
    };
    let {id, title, description, image, servings, cookingTime, rating, difficulty, tags = []}: Props = $props();

    const thumbnail = $derived(imageVariantUrl(image, "thumb"));
    const thumbnailSrcset = $derived(isUploadedImage(image)
        ? `${imageVariantUrl(image, "thumb")} 480w, ${imageVariantUrl(image, "medium")} 960w`
        : undefined);
    const displayTags = $derived.by(() => {
        const seen = new Set<string>();
        const unique: string[] = [];
        for (const raw of tags) {
            const cleaned = raw.trim();
            const key = cleaned.toLowerCase();
            if (!key || seen.has(key)) continue;
            seen.add(key);
            unique.push(cleaned);
        }
        return unique;
    });
    const visibleTags = $derived(displayTags.slice(0, 2));
    const hiddenTagCount = $derived(Math.max(0, displayTags.length - visibleTags.length));
</script>

<a
        class="group flex h-full flex-col overflow-hidden rounded-xl border border-border/70 bg-card transition-colors hover:border-border hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        href="/recipe/{id}"
>
    <div class="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        {#if thumbnail}
            <img
                    alt={title}
                    class="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    decoding="async"
                    loading="lazy"
                    sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 100vw"
                    src={thumbnail}
                    srcset={thumbnailSrcset}
            >
        {:else}
            <div class="grid h-full place-items-center text-muted-foreground/70">
                <UtensilsCrossed class="size-8" aria-hidden="true"/>
            </div>
        {/if}
        <Badge class="absolute right-2.5 top-2.5 border-transparent bg-background/75 text-foreground backdrop-blur-md" variant="secondary">
            {difficultyLabels[difficulty] ?? difficulty}
        </Badge>
        {#if visibleTags.length > 0}
            {#if thumbnail}
                <div class="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 via-black/20 to-transparent" aria-hidden="true"></div>
            {/if}
            <div class="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center gap-1.5 overflow-hidden">
                {#each visibleTags as tag (tag)}
                    <Badge
                        class="min-w-0 shrink border-transparent bg-background/75 px-2 py-0.5 text-[11px] leading-4 text-foreground backdrop-blur-md"
                        variant="secondary"
                    >
                        <span class="truncate">{tag}</span>
                    </Badge>
                {/each}
                {#if hiddenTagCount > 0}
                    <Badge
                        class="shrink-0 border-transparent bg-background/75 px-2 py-0.5 text-[11px] leading-4 text-muted-foreground backdrop-blur-md"
                        variant="secondary"
                    >
                        +{hiddenTagCount}
                    </Badge>
                {/if}
            </div>
        {/if}
    </div>
    <div class="flex flex-1 flex-col gap-1 p-3.5 sm:p-4">
        <h3 class="line-clamp-2 text-base font-medium leading-snug tracking-tight">{title}</h3>
        <p class="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div class="mt-auto flex items-center gap-2 pt-3 text-xs text-muted-foreground">
            <span class="flex items-center gap-1">
                <Clock class="size-3.5 text-primary"/>
                {m["recipe.common.duration"]({count: cookingTime})}
            </span>
            <span class="size-0.5 shrink-0 rounded-full bg-muted-foreground/40"></span>
            <span class="flex items-center gap-1">
                <UserRound class="size-3.5 text-primary"/>
                {m["recipe.common.servingsCount"]({count: servings})}
            </span>
            {#if rating != null}
                <span class="ml-auto flex items-center gap-1 font-medium text-foreground">
                    <Star class="size-3.5" fill="currentColor"/>
                    {rating}
                </span>
            {/if}
        </div>
    </div>
</a>
