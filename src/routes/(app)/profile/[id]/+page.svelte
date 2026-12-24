<script lang="ts">
    import {createListPosition} from "$lib/list-position";
    import {page} from "$app/state";
    import {Settings, UserRoundX} from "lucide-svelte";
    import RecipeList from "$lib/components/recipe/widgets/RecipeList.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import {m} from "$lib/paraglide/messages";
    import {Spinner} from "$lib/components/ui/spinner";
    import * as Avatar from "$lib/components/ui/avatar";
    import {Button} from "$lib/components/ui/button";
    import {imageVariantUrl} from "$lib/images";
    import {getRecipesByUserId} from "$lib/functions/recipe.remote";
    import {getUserById} from "$lib/functions/user.remote";
    import type {Recipe} from "$lib/server/db/recipe";
    import type {PublicUserProfile} from "$lib/server/db/user";
    import type {PageProps} from "./$types";

    const position = createListPosition();
    export const snapshot = position.snapshot;

    const {data}: PageProps = $props();
    let user = $state<PublicUserProfile | null>(null);
    let recipes = $state<Recipe[]>([]);
    let loading = $state(true);
    let failed = $state(false);
    const profileId = $derived(page.params.id ?? "");
    const own = $derived(profileId === data.user.id);
    const title = $derived(user ? m["profile.userRecipes"]({username: user.username}) : m["nav.profile"]());
    let requestId = 0;

    async function load() {
        const run = ++requestId;
        loading = true;
        failed = false;
        user = null;

        try {
            const [profile, recipesByUser] = await Promise.all([
                getUserById({userId: profileId}).run(),
                getRecipesByUserId({userId: profileId}).run()
            ]);
            if (run !== requestId) return;
            user = profile;
            recipes = recipesByUser;
        } catch {
            if (run === requestId) failed = true;
        } finally {
            if (run === requestId) {
                loading = false;
                if (!failed) void position.resume();
            }
        }
    }

    $effect(() => {
        if (profileId) queueMicrotask(load);
    });
</script>

<svelte:head>
    <title>{title} · Cookify</title>
</svelte:head>

{#if loading}
    <div role="status" class="flex items-center justify-center py-12">
        <Spinner class="size-8" aria-hidden="true"/>
        <span class="sr-only">{m.loading()}</span>
    </div>
{:else if failed}
    <h1 class="page-title mb-5">{title}</h1>
    <ErrorState onRetry={load}/>
{:else if user}
    <RecipeList
        userId={data.user.id}
        {recipes}
        showFilters={false}
        {title}
        emptyMessage={own ? m["recipe.list.emptyOwn"]() : m["recipe.list.emptyProfile"]()}
        emptyHref={own ? "/recipe/create" : "/recipe/search"}
        emptyLabel={own ? m["nav.create"]() : m["recipe.list.browse"]()}
    >
        {#snippet avatar()}
            {#if user}
                <Avatar.Root aria-hidden="true" class="size-12 shrink-0 ring-1 ring-border sm:size-16">
                    {#if user.avatar}
                        <Avatar.Image alt="" src={imageVariantUrl(user.avatar, "thumb")}/>
                    {/if}
                    <Avatar.Fallback class="font-medium text-primary">{user.username.slice(0, 2).toUpperCase()}</Avatar.Fallback>
                </Avatar.Root>
            {/if}
        {/snippet}
        {#snippet actions()}
            {#if own}
                <Button href="/settings" variant="outline"><Settings aria-hidden="true"/>{m["nav.settings"]()}</Button>
            {/if}
        {/snippet}
    </RecipeList>
{:else}
    <div class="flex flex-col items-center gap-4 py-12 text-center">
        <UserRoundX class="size-9 text-muted-foreground" aria-hidden="true"/>
        <h1 class="section-title">{m["profile.userNotFound"]()}</h1>
        <Button href="/recipe/search">{m["recipe.list.browse"]()}</Button>
    </div>
{/if}
