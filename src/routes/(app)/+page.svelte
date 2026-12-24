<script lang="ts">
    import {onMount} from "svelte";
    import type {PageProps} from "./$types";
    import InstallPrompt from "$lib/components/pwa/InstallPrompt.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import RecipeCard from "$lib/components/recipe/widgets/RecipeCard.svelte";
    import RecipeCardSkeleton from "$lib/components/recipe/widgets/RecipeCardSkeleton.svelte";
    import RecipeFeed from "$lib/components/recipe/widgets/RecipeFeed.svelte";
    import RecipeImage from "$lib/components/recipe/widgets/RecipeImage.svelte";
    import {Button} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import {getMealPlan} from "$lib/functions/meal-plan.remote";
    import {
        getDiscoverRecipes,
        getFavoriteRecipes,
        getForYouRecipes,
        getPopularRecipes,
        getRecipes
    } from "$lib/functions/recipe.remote";
    import {m} from "$lib/paraglide/messages";
    import {servingsQuery} from "$lib/servings";
    import {CalendarDays, ChevronRight, Clock, Heart, Plus, Search, Users, UtensilsCrossed} from "lucide-svelte";

    type MealPlan = Awaited<ReturnType<typeof getMealPlan>>;
    type RecentRecipes = Awaited<ReturnType<typeof getRecipes>>;
    type Favorites = Awaited<ReturnType<typeof getFavoriteRecipes>>;
    type RecipePreview = {id: number; title: string; image: string; cookingTime: number};

    const {data}: PageProps = $props();
    let meals = $state<Promise<MealPlan>>();
    let recent = $state<Promise<RecentRecipes>>();
    let favorites = $state<Promise<Favorites>>();
    let planDate: string | undefined;

    function localDate(): string {
        const date = new Date();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${date.getFullYear()}-${month}-${day}`;
    }

    function loadMeals() {
        planDate = localDate();
        meals = getMealPlan({startDate: planDate, endDate: planDate}).run();
    }

    function loadRecent() {
        recent = getRecipes({author: "user", limit: 4, orderBy: "recent"}).run();
    }

    function loadFavorites() {
        favorites = getFavoriteRecipes({preview: true}).run();
    }

    function refreshDate() {
        if (planDate && planDate !== localDate()) loadMeals();
    }

    onMount(() => {
        planDate = localDate();
        queueMicrotask(() => {
            loadMeals();
            loadRecent();
            loadFavorites();
        });
    });
</script>

<svelte:window onfocus={refreshDate}/>

{#snippet recipeRow(recipe: RecipePreview, href: string, detail?: string)}
    <li>
        <a class="group -mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-accent/70 active:bg-accent" {href}>
            <div class="size-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                <RecipeImage image={recipe.image}/>
            </div>
            <div class="min-w-0 flex-1">
                <p class="line-clamp-2 text-sm font-medium leading-snug">{recipe.title}</p>
                <p class="mt-1 text-xs text-muted-foreground">{detail ?? m["recipe.common.duration"]({count: recipe.cookingTime})}</p>
            </div>
            <ChevronRight class="size-4 shrink-0 text-muted-foreground transition-transform motion-safe:group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true"/>
        </a>
    </li>
{/snippet}

{#snippet loadingState()}
    <div role="status" class="grid min-h-28 flex-1 place-content-center">
        <Spinner/>
        <span class="sr-only">{m.loading()}</span>
    </div>
{/snippet}

{#snippet recentSkeleton()}
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4" role="status">
        <span class="sr-only">{m.loading()}</span>
        {#each Array(4) as _}
            <RecipeCardSkeleton compact/>
        {/each}
    </div>
{/snippet}

<svelte:head>
    <title>{m["routes.home.cookbook"]()} · Cookify</title>
</svelte:head>

<div class="flex flex-col gap-6 sm:gap-8">
    <header class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="page-title">{m["routes.home.cookbook"]()}</h1>
        <div class="grid w-full grid-cols-1 items-stretch min-[20rem]:grid-cols-2 gap-2 sm:w-auto">
            <Button href="/recipe/search" variant="outline" class="min-h-11 max-sm:px-2 max-[22.5625rem]:text-[0.8125rem]">
                <Search class="size-4 max-[22.5rem]:hidden" aria-hidden="true"/>
                {m["recipe.list.searchPlaceholder"]()}
            </Button>
            <Button href="/recipe/create" class="min-h-11 max-sm:px-2 max-[22.5625rem]:text-[0.8125rem]">
                <Plus class="size-4 max-[22.5rem]:hidden" aria-hidden="true"/>
                {m["nav.create"]()}
            </Button>
        </div>
    </header>

    <InstallPrompt/>

    <div class="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6">
        <section aria-labelledby="today-meals" class="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
            <div class="flex flex-wrap items-center justify-between gap-x-1 px-4 py-2 lg:px-5">
                <h2 id="today-meals" class="flex items-center gap-2 font-semibold max-[23.125rem]:text-sm lg:text-lg">
                    <CalendarDays class="size-[1.125rem] shrink-0 text-primary" aria-hidden="true"/>
                    {m["routes.home.todayPlanned"]()}
                </h2>
                <Button href="/meal-plan" variant="ghost" size="sm" class="-mr-2 min-h-11 px-2 text-primary max-[23.125rem]:text-xs max-[23.125rem]:gap-1">
                    {m["nav.mealPlan"]()}
                    <ChevronRight class="size-4" aria-hidden="true"/>
                </Button>
            </div>
            {#await meals}
                {@render loadingState()}
            {:then entries}
                {#if entries?.length === 1}
                    {@const meal = entries[0]}
                    {@const recipe = meal.recipe}
                    <a
                        class="group relative flex min-h-52 flex-1 items-end overflow-hidden bg-muted p-4 text-white focus-visible:-outline-offset-4 sm:min-h-64 sm:p-6"
                        href={`/recipe/${recipe.id}${servingsQuery(meal.servings ?? undefined)}`}
                    >
                        <RecipeImage image={recipe.image} variant="medium" loading="eager"
                            sizes="(min-width: 1280px) 700px, (min-width: 768px) 55vw, 100vw"
                            class="absolute inset-0 transition-transform duration-500 motion-safe:group-hover:scale-[1.03]"/>
                        <div class="absolute inset-0 bg-linear-to-t from-black/95 via-black/55 to-black/5"></div>
                        <div class="relative flex w-full min-w-0 items-center justify-between gap-3">
                            <div class="min-w-0">
                                <h3 class="line-clamp-3 text-xl font-semibold leading-tight tracking-tight sm:text-2xl lg:text-3xl">{recipe.title}</h3>
                                <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
                                    <span class="inline-flex items-center gap-1.5">
                                        <Clock class="size-4" aria-hidden="true"/>
                                        {m["recipe.common.duration"]({count: recipe.cookingTime})}
                                    </span>
                                    <span class="inline-flex items-center gap-1.5">
                                        <Users class="size-4" aria-hidden="true"/>
                                        {m["recipe.common.servingsCount"]({count: meal.servings ?? recipe.servings})}
                                    </span>
                                </div>
                            </div>
                            <span class="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/50 bg-black/30 transition-colors group-hover:bg-black/60">
                                <ChevronRight class="size-5" aria-hidden="true"/>
                            </span>
                        </div>
                    </a>
                {:else if entries?.length}
                    <ul class="divide-y border-t px-4 py-1 lg:px-5">
                        {#each entries as entry (entry.id)}
                            {@const href = `/recipe/${entry.recipe.id}${servingsQuery(entry.servings ?? undefined)}`}
                            {@render recipeRow(entry.recipe, href, m["recipe.common.servingsCount"]({count: entry.servings ?? entry.recipe.servings}))}
                        {/each}
                    </ul>
                {:else if entries}
                    <div class="flex min-h-28 flex-1 flex-col items-center justify-center gap-3 border-t px-5 py-5 text-center text-sm text-muted-foreground">
                        <CalendarDays class="size-7" aria-hidden="true"/>
                        <p>{m["routes.home.noMealsToday"]()}</p>
                    </div>
                {:else}
                    {@render loadingState()}
                {/if}
            {:catch}
                <ErrorState onRetry={loadMeals}/>
            {/await}
        </section>

        <section aria-labelledby="cookbook-favorites" class="flex min-w-0 flex-col rounded-2xl border bg-card px-4 lg:px-5">
            <div class="flex flex-wrap items-center justify-between gap-x-1 border-b py-2">
                <h2 id="cookbook-favorites" class="flex items-center gap-2 font-semibold max-[23.125rem]:text-sm lg:text-lg">
                    <Heart class="size-[1.125rem] shrink-0 text-primary" aria-hidden="true"/>
                    {m["routes.favorites.title"]()}
                </h2>
                <Button href="/favorites" variant="ghost" size="sm" class="-mr-2 min-h-11 px-2 text-primary max-[23.125rem]:text-xs max-[23.125rem]:gap-1">
                    {m["routes.home.allFavorites"]()}
                    <ChevronRight class="size-4" aria-hidden="true"/>
                </Button>
            </div>
            {#await favorites}
                {@render loadingState()}
            {:then recipes}
                {#if recipes?.length}
                    <ul class="divide-y divide-border/70 py-1.5">
                        {#each recipes as recipe (recipe.id)}
                            {@render recipeRow(recipe, `/recipe/${recipe.id}`)}
                        {/each}
                    </ul>
                {:else if recipes}
                    <div class="flex min-h-28 flex-1 flex-col items-center justify-center gap-3 py-5 text-center text-sm text-muted-foreground">
                        <Heart class="size-7" aria-hidden="true"/>
                        <p>{m["routes.home.noFavorites"]()}</p>
                    </div>
                {:else}
                    {@render loadingState()}
                {/if}
            {:catch}
                <ErrorState onRetry={loadFavorites}/>
            {/await}
        </section>
    </div>

    <section aria-labelledby="recent-recipes" class="min-w-0">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-x-3 sm:mb-4">
            <h2 id="recent-recipes" class="section-title max-[24.375rem]:text-base">{m["routes.home.recentlyAdded"]()}</h2>
            <Button href={`/profile/${data.user.id}`} variant="ghost" size="sm" class="-mr-2 min-h-11 px-2 text-primary max-[24.375rem]:text-xs">
                {m["routes.home.allOwnRecipes"]()}
                <ChevronRight class="size-4" aria-hidden="true"/>
            </Button>
        </div>
        {#await recent}
            {@render recentSkeleton()}
        {:then recipes}
            {#if recipes?.length}
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                    {#each recipes as recipe (recipe.id)}
                        <RecipeCard {...recipe} compact/>
                    {/each}
                </div>
            {:else if recipes}
                <div class="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-8 text-center">
                    <UtensilsCrossed class="size-7 text-muted-foreground" aria-hidden="true"/>
                    <p class="text-sm text-muted-foreground">{m["recipe.list.noRecipes"]()}</p>
                    <Button href="/recipe/create" size="sm" variant="outline">
                        <Plus class="size-4" aria-hidden="true"/>
                        {m["nav.create"]()}
                    </Button>
                </div>
            {:else}
                {@render recentSkeleton()}
            {/if}
        {:catch}
            <ErrorState onRetry={loadRecent}/>
        {/await}
    </section>

    <RecipeFeed title={m["routes.home.forYou"]()} load={() => getForYouRecipes().run()}/>
    <RecipeFeed title={m["routes.home.popularRecipes"]()} href="/recipe/search?sort=popular" load={() => getPopularRecipes().run()}/>
    <RecipeFeed title={m["routes.home.discover"]()} shuffle load={() => getDiscoverRecipes().run()}/>
</div>
