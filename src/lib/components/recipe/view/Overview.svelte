<script lang="ts">
    import {
        Check, ChefHat, Clock, Download, Edit, Ellipsis, ExternalLink, Heart,
        Library, Share2, Sparkles, Star, Trash2, Users, WifiOff
    } from "lucide-svelte";
    import {goto} from "$app/navigation";
    import {tick} from "svelte";
    import {toast} from "svelte-sonner";
    import * as Dialog from "$lib/components/ui/dialog";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
    import {Badge} from "$lib/components/ui/badge";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import RecipeImage from "$lib/components/recipe/widgets/RecipeImage.svelte";
    import RecipeCollections from "./RecipeCollections.svelte";
    import RecipeShare from "./RecipeShare.svelte";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import {deleteRecipe, likeRecipe, rateRecipe} from "$lib/functions/recipe.remote";
    import {estimateNutrition} from "$lib/functions/ai.remote";
    import {type Difficulty, difficultyLabels} from "$lib/types/recipe";
    import {normalizeRecipeSourceUrl} from "$lib/recipe-source";
    import {servingsQuery} from "$lib/servings";

    type Props = {
        id: number;
        userId: string;
        title: string;
        description: string;
        sourceUrl?: string | null;
        difficulty: Difficulty;
        servings: number;
        cookServings?: number;
        cookingTime: number;
        image: string;
        isFavorite: boolean;
        recipeOwner: boolean;
        averageRating: number | null;
        ratingCount: number;
        userRating: number | null;
        readonly?: boolean;
        sharePath?: string | null;
        tags?: string[];
        calories?: number | null;
        protein?: number | null;
        carbs?: number | null;
        fat?: number | null;
        fiber?: number | null;
        aiEnabled?: boolean;
        offlineReady?: boolean;
        savedOffline?: boolean;
        onToggleOffline?: () => void;
        onDeleted?: () => void;
    };

    let {
        title, description, sourceUrl, difficulty, servings, cookServings, cookingTime, image,
        id: recipeId, isFavorite, recipeOwner, averageRating: initialAverageRating,
        ratingCount: initialRatingCount, userRating: initialUserRating,
        readonly = false, sharePath, tags = [], calories = null, protein = null,
        carbs = null, fat = null, fiber = null, aiEnabled = false,
        offlineReady = false, savedOffline = false, onToggleOffline, onDeleted
    }: Props = $props();

    let averageRating = $derived(initialAverageRating);
    let ratingCount = $derived(initialRatingCount);
    let userRating = $derived(initialUserRating);
    let favorite = $derived(isFavorite);
    let nutrition = $derived({calories, protein, carbs, fat, fiber});
    let sharePathState = $derived(sharePath ?? null);
    let isSavingFavorite = $state(false);
    let hoverRating = $state<number | null>(null);
    let isSubmittingRating = $state(false);
    let isDeleting = $state(false);
    let isEstimatingNutrition = $state(false);
    let showDeleteDialog = $state(false);
    let showRatingDialog = $state(false);
    let showCollections = $state(false);
    let showShare = $state(false);
    let menuTrigger = $state<HTMLButtonElement | null>(null);
    let shareTrigger = $state<HTMLElement | null>(null);

    const sourceLink = $derived(normalizeRecipeSourceUrl(sourceUrl));
    const formatRating = new Intl.NumberFormat(getLocale(), {minimumFractionDigits: 1, maximumFractionDigits: 1});
    const cookLink = $derived(readonly
        ? sharePathState && `${sharePathState}?cook=1${cookServings ? `&servings=${cookServings}` : ""}`
        : `/recipe/${recipeId}/cook${servingsQuery(cookServings)}`);
    const canSaveOffline = $derived(offlineReady && !!onToggleOffline);
    const offlineLabel = $derived(savedOffline ? m["offline.removeRecipe"]() : m["offline.saveRecipe"]());
    const mainAction = "flex-1 gap-1.5 has-[>svg]:px-1.5 sm:flex-none sm:gap-2 sm:has-[>svg]:px-4";
    const narrowAction = $derived(canSaveOffline ? "max-[23.4375rem]:flex-1" : "max-[20rem]:flex-1");

    function restoreFocus(event: Event) {
        event.preventDefault();
        (readonly ? shareTrigger : menuTrigger)?.focus({preventScroll: true});
    }

    async function handleRate(value: number) {
        if (readonly || isSubmittingRating) return;
        isSubmittingRating = true;
        try {
            const response = await rateRecipe({recipeId, rating: value});
            averageRating = response.average;
            ratingCount = response.count;
            userRating = response.rating;
            showRatingDialog = false;
            toast.success(m["recipe.common.ratingSaved"]());
        } catch {
            toast.error(m["actions.error"]());
        } finally {
            isSubmittingRating = false;
        }
    }

    async function deleteRecipeOnClick() {
        if (isDeleting) return;
        isDeleting = true;
        try {
            await deleteRecipe({recipeId});
            onDeleted?.();
            await tick();
            await goto("/");
        } catch {
            toast.error(m["actions.error"]());
        } finally {
            isDeleting = false;
        }
    }

    async function likeRecipeOnClick() {
        if (readonly || isSavingFavorite) return;
        isSavingFavorite = true;
        favorite = !favorite;
        try {
            await likeRecipe({recipeId});
        } catch {
            favorite = !favorite;
            toast.error(m["actions.error"]());
        } finally {
            isSavingFavorite = false;
        }
    }

    async function estimateNutritionOnClick() {
        if (isEstimatingNutrition || !recipeOwner) return;
        isEstimatingNutrition = true;
        try {
            nutrition = await estimateNutrition({recipeId});
            toast.success(m["recipe.ai.nutrition.success"]());
        } catch {
            toast.error(m["recipe.ai.nutrition.error"]());
        } finally {
            isEstimatingNutrition = false;
        }
    }
</script>

<div class="recipe-overview mb-6 w-full sm:mb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-8">
    {#if image}
        <div class="hero relative -mx-(--gutter) -mt-4 mb-5 aspect-video max-h-[min(44svh,30rem)] w-[calc(100%+2*var(--gutter))] overflow-hidden border-b border-border/60 bg-muted max-[23.4375rem]:max-h-[25svh] sm:mx-0 sm:mt-0 sm:mb-6 sm:w-full sm:rounded-2xl sm:border lg:col-span-full">
            <RecipeImage {image} alt={title} class="absolute inset-0" variant="medium" loading="eager"
                         sizes="(min-width: 1280px) 1232px, (min-width: 560px) and (max-width: 1023px) and (max-height: 544px) 33vw, 100vw"/>
        </div>
    {/if}
    <h1 class="text-2xl font-semibold leading-tight tracking-tight wrap-anywhere sm:text-3xl xl:text-4xl">{title}</h1>
    <div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground lg:col-start-1" aria-live="polite">
        {#if averageRating != null && ratingCount > 0}
            <span class="flex items-center gap-1.5 font-medium text-foreground">
                <Star class="size-4 fill-current text-amber-600 dark:text-amber-400"/>
                {formatRating.format(averageRating)}
            </span>
            <span class="size-1 rounded-full bg-muted-foreground/60"></span>
        {:else}
            <Star class="size-4"/>
        {/if}
        <p>{m["recipe.common.reviews"]({count: ratingCount})}</p>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2 lg:col-start-2 lg:row-span-2 lg:mt-0 lg:justify-end lg:self-start {image ? 'lg:row-start-2' : 'lg:row-start-1'}">
        {#if cookLink}
            <Button class="{mainAction} {canSaveOffline ? 'max-[23.4375rem]:basis-full' : 'max-[20rem]:basis-full'}"
                    href={cookLink} size="lg">
                <ChefHat class="size-4"/>
                {m["recipe.cookMode.title"]()}
            </Button>
        {/if}
        {#if readonly}
            <Button class={mainAction} bind:ref={shareTrigger} onclick={() => showShare = true}
                    size="lg" variant="secondary" aria-haspopup="dialog" disabled={!sharePathState}>
                <Share2 class="size-4"/>
                {m["actions.share"]()}
            </Button>
        {:else}
            <Button aria-label={m["nav.favorites"]()} title={m["nav.favorites"]()} aria-pressed={favorite} disabled={isSavingFavorite}
                    onclick={likeRecipeOnClick} size="icon" variant="outline"
                    class="h-12 w-11 min-w-11 rounded-xl aria-pressed:text-primary sm:w-auto sm:px-3 {narrowAction}">
                <Heart class="size-4" fill={favorite ? "currentColor" : "none"}/>
                <span class="action-label hidden sm:inline">{m["nav.favorites"]()}</span>
            </Button>
            <Dialog.Root bind:open={showRatingDialog} onOpenChange={() => hoverRating = null}>
                <Dialog.Trigger aria-label={m["actions.rate"]()} title={m["actions.rate"]()}
                                class={buttonVariants({variant: "outline", size: "icon", class: "h-12 w-11 min-w-11 rounded-xl sm:w-auto sm:px-3 " + narrowAction})}>
                    <Star class="size-4 {userRating != null ? 'fill-current text-amber-600 dark:text-amber-400' : ''}"/>
                    <span class="action-label hidden sm:inline">{m["actions.rate"]()}</span>
                </Dialog.Trigger>
                <Dialog.Content>
                    <Dialog.Header>
                        <Dialog.Title>{m["recipe.common.ratePrompt"]()}</Dialog.Title>
                        <Dialog.Description>{m["recipe.common.rateSubtitle"]()}</Dialog.Description>
                    </Dialog.Header>
                    <div class="flex justify-center gap-1 py-2" role="group" aria-label={m["actions.rate"]()} aria-busy={isSubmittingRating}>
                        {#each [1, 2, 3, 4, 5] as star}
                            {@const active = star <= (hoverRating ?? userRating ?? 0)}
                            <button
                                type="button"
                                aria-label={m["recipe.common.rateStars"]({value: star})}
                                aria-pressed={userRating === star}
                                class="flex size-11 cursor-pointer items-center justify-center rounded-lg transition hover:bg-accent disabled:cursor-wait disabled:opacity-70"
                                disabled={isSubmittingRating}
                                onmouseenter={() => hoverRating = star}
                                onmouseleave={() => hoverRating = null}
                                onclick={() => handleRate(star)}
                            >
                                <Star class="size-7 {active ? 'fill-current text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}"/>
                            </button>
                        {/each}
                    </div>
                    <Dialog.Footer>
                        {#if isSubmittingRating}<Spinner aria-label={m.loading()}/>{/if}
                        <Dialog.Close class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                    </Dialog.Footer>
                </Dialog.Content>
            </Dialog.Root>
            {#if canSaveOffline}
                <Button aria-label={offlineLabel} title={offlineLabel} aria-pressed={savedOffline} onclick={onToggleOffline}
                        size="icon" variant={savedOffline ? "secondary" : "outline"} class="h-12 w-11 rounded-xl {narrowAction}">
                    {#if savedOffline}
                        <Check class="size-4 text-primary"/>
                    {:else}
                        <Download class="size-4"/>
                    {/if}
                </Button>
            {/if}
            <DropdownMenu.Root>
                <DropdownMenu.Trigger bind:ref={menuTrigger} aria-label={m["actions.more"]()} title={m["actions.more"]()}
                                      class={buttonVariants({variant: "outline", size: "icon", class: "h-12 w-11 rounded-xl " + narrowAction})}>
                    <Ellipsis class="size-5"/>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content align="end" class="w-64 max-w-[calc(100vw-2rem)]" collisionPadding={8}
                                      onCloseAutoFocus={(event) => {
                                          if (showDeleteDialog || showCollections || showShare) event.preventDefault();
                                      }}>
                    {#if recipeOwner}
                        <DropdownMenu.Item>
                            {#snippet child({props})}
                                <a {...props} href="/recipe/{recipeId}/edit">
                                    <Edit class="size-4"/>
                                    {m["actions.edit"]()}
                                </a>
                            {/snippet}
                        </DropdownMenu.Item>
                    {/if}
                    <DropdownMenu.Item onSelect={() => showCollections = true} aria-haspopup="dialog">
                        <Library class="size-4"/>
                        {m["actions.collections"]()}
                    </DropdownMenu.Item>
                    {#if recipeOwner || sharePathState}
                        <DropdownMenu.Item onSelect={() => showShare = true} aria-haspopup="dialog">
                            <Share2 class="size-4"/>
                            {m["actions.share"]()}
                        </DropdownMenu.Item>
                    {/if}
                    {#if recipeOwner && aiEnabled}
                        <DropdownMenu.Item disabled={isEstimatingNutrition} onSelect={estimateNutritionOnClick}>
                            <Sparkles class="size-4"/>
                            {m["recipe.ai.nutrition.button"]()}
                        </DropdownMenu.Item>
                    {/if}
                    {#if canSaveOffline && savedOffline}
                        <DropdownMenu.Item>
                            {#snippet child({props})}
                                <a {...props} href="/offline">
                                    <WifiOff class="size-4"/>
                                    {m["offline.savedRecipes"]()}
                                </a>
                            {/snippet}
                        </DropdownMenu.Item>
                    {/if}
                    {#if recipeOwner}
                        <DropdownMenu.Separator/>
                        <DropdownMenu.Item variant="destructive" onSelect={() => showDeleteDialog = true} aria-haspopup="dialog">
                            <Trash2 class="size-4"/>
                            {m["actions.delete"]()}
                        </DropdownMenu.Item>
                    {/if}
                </DropdownMenu.Content>
            </DropdownMenu.Root>
        {/if}
    </div>

    {#if description || sourceLink}
        <div class="mt-3 max-w-[70ch] text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base col-span-full">
            {#if description}
                <p class="whitespace-pre-line wrap-anywhere">{description}</p>
            {/if}
            {#if sourceLink}
                <a class="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
                   href={sourceLink} target="_blank" rel="noopener noreferrer">
                    {m["recipe.common.originalRecipe"]()}
                    <ExternalLink class="size-3.5" aria-hidden="true"/>
                </a>
            {/if}
        </div>
    {/if}

    <div class="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-medium sm:gap-2 sm:text-[0.8125rem] col-span-full">
        <span class="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 sm:px-3">
            <Clock class="size-3.5 text-primary"/>
            {m["recipe.common.duration"]({count: cookingTime})}
        </span>
        <span class="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border/70 bg-card px-2.5 sm:px-3">
            <Users class="size-3.5 text-primary"/>
            {m["recipe.common.servingsCount"]({count: cookServings ?? servings})}
        </span>
        <span class="inline-flex min-h-8 items-center rounded-full border border-border/70 bg-card px-2.5 sm:px-3">
            {difficultyLabels[difficulty]}
        </span>
    </div>

    {#if tags.length > 0}
        <div class="mt-3 flex flex-wrap gap-1.5 col-span-full">
            {#each tags as tag}
                <Badge variant="outline" class="max-w-full text-center whitespace-normal wrap-anywhere {readonly ? 'min-h-8' : 'min-h-11 sm:min-h-9 pointer-coarse:min-h-11'}"
                       href={readonly ? undefined : "/recipe/search?tag=" + encodeURIComponent(tag)}>{tag}</Badge>
            {/each}
        </div>
    {/if}

    {#if isEstimatingNutrition}
        <div role="status" class="mt-5 flex items-center gap-2 text-sm text-muted-foreground col-span-full">
            <Spinner aria-hidden="true"/>
            {m.loading()}
        </div>
    {:else if Object.values(nutrition).some(value => value != null)}
        <div class="mt-5 flex flex-wrap items-center gap-1.5 col-span-full">
            <span class="mr-1 w-full text-xs font-medium uppercase tracking-wide text-muted-foreground sm:w-auto">{m["recipe.common.nutrition.title"]()}</span>
            {#if nutrition.calories != null}
                <Badge variant="secondary">{m["recipe.common.nutrition.calories"]({value: nutrition.calories})}</Badge>
            {/if}
            {#if nutrition.protein != null}
                <Badge variant="secondary">{m["recipe.common.nutrition.protein"]({value: nutrition.protein})}</Badge>
            {/if}
            {#if nutrition.carbs != null}
                <Badge variant="secondary">{m["recipe.common.nutrition.carbs"]({value: nutrition.carbs})}</Badge>
            {/if}
            {#if nutrition.fat != null}
                <Badge variant="secondary">{m["recipe.common.nutrition.fat"]({value: nutrition.fat})}</Badge>
            {/if}
            {#if nutrition.fiber != null}
                <Badge variant="secondary">{m["recipe.common.nutrition.fiber"]({value: nutrition.fiber})}</Badge>
            {/if}
        </div>
    {/if}
</div>

<Dialog.Root bind:open={showShare}>
    <Dialog.Content onCloseAutoFocus={restoreFocus}>
        <RecipeShare {recipeId} {title} {description} owner={recipeOwner && !readonly}
                     bind:path={sharePathState} onRevoke={() => showShare = false}/>
    </Dialog.Content>
</Dialog.Root>

{#if !readonly}
    <Dialog.Root bind:open={showCollections}>
        <Dialog.Content onCloseAutoFocus={restoreFocus}>
            <RecipeCollections/>
        </Dialog.Content>
    </Dialog.Root>
    <Dialog.Root bind:open={showDeleteDialog}>
        <Dialog.Content onCloseAutoFocus={restoreFocus}>
            <Dialog.Header>
                <Dialog.Title>{m["actions.deleteRecipe"]()}</Dialog.Title>
                <Dialog.Description>
                    <strong class="mb-1 block font-medium text-foreground wrap-anywhere">{title}</strong>
                    {m["actions.confirmDelete"]()}
                </Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>
                <Dialog.Close class={buttonVariants({variant: "outline"})} disabled={isDeleting}>
                    {m["actions.cancel"]()}
                </Dialog.Close>
                <Button onclick={deleteRecipeOnClick} disabled={isDeleting} aria-busy={isDeleting} variant="destructive">
                    {#if isDeleting}<Spinner aria-hidden="true"/>{/if}
                    {m["actions.deleteRecipe"]()}
                </Button>
            </Dialog.Footer>
        </Dialog.Content>
    </Dialog.Root>
{/if}

<style>
    @media (min-width: 35rem) and (max-width: 63.99rem) and (max-height: 34rem) {
        .recipe-overview:has(.hero) {
            display: grid;
            grid-template-columns: min(32%, 18rem) minmax(0, 1fr);
            column-gap: 1rem;
        }

        .hero {
            grid-row: span 3;
            aspect-ratio: auto;
            width: 100%;
            max-height: 15rem;
            margin: 0;
            border-radius: 1rem;
        }

        .recipe-overview h1 {
            font-size: clamp(1.25rem, 3vw, 1.5rem);
        }

        .action-label {
            display: none;
        }
    }
</style>
