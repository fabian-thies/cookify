<script lang="ts">
    import {goto} from '$app/navigation';
    import {page} from '$app/state';
    import {BookOpen, ChefHat, ChevronLeft, Home, RefreshCw, Trash2, Users, WifiOff} from 'lucide-svelte';
    import {onMount} from 'svelte';
    import {toast} from 'svelte-sonner';
    import CookMode from '$lib/components/recipe/view/CookMode.svelte';
    import RecipeBody from '$lib/components/recipe/view/RecipeBody.svelte';
    import {Button} from '$lib/components/ui/button';
    import {Spinner} from '$lib/components/ui/spinner';
    import {Toaster} from '$lib/components/ui/sonner';
    import {m} from '$lib/paraglide/messages';
    import {listOfflineRecipes, removeOfflineRecipe, type OfflineRecipe} from '$lib/offline-recipes';
    import {parseServings} from '$lib/servings';

    let recipes = $state<OfflineRecipe[]>([]);
    let ready = $state(false);
    let offline = $state(false);
    const requested = $derived(ready ? page.url.searchParams.get('recipe') : null);
    const recipe = $derived(recipes.find(item => item.id === Number(requested)));
    const cooking = $derived(ready && page.url.searchParams.get('cook') === '1');
    let desiredServings = $state<number>();
    const portionQuery = $derived(desiredServings ? `&servings=${desiredServings}` : '');

    $effect(() => {
        requested;
        desiredServings = parseServings(page.url.searchParams.get('servings'));
    });

    function loadCopies() {
        recipes = listOfflineRecipes();
        offline = !navigator.onLine;
        ready = true;
    }

    onMount(() => {
        loadCopies();
        const events = ['storage', 'pageshow', 'focus', 'online', 'offline'];
        for (const event of events) window.addEventListener(event, loadCopies);
        return () => {
            for (const event of events) window.removeEventListener(event, loadCopies);
        };
    });

    function removeCopy(id: number) {
        try {
            const restore = removeOfflineRecipe(id);
            loadCopies();
            if (restore) {
                toast.success(m['offline.removed'](), {
                    action: {
                        label: m['offline.undo'](),
                        onClick: () => {
                            try {
                                restore();
                                loadCopies();
                            } catch {
                                toast.error(m['offline.saveError']());
                            }
                        }
                    }
                });
            }
        } catch {
            toast.error(m['offline.removeError']());
        }
    }
</script>

<svelte:head><title>{recipe?.title ?? m['offline.savedRecipes']()} · Cookify</title></svelte:head>
<Toaster offset={cooking ? 16 : 80} position="top-center" richColors/>

{#if !ready}
    <main class="grid min-h-dvh place-content-center">
        <p role="status" class="flex items-center gap-2 text-muted-foreground">
            <Spinner aria-hidden="true"/>{m.loading()}
        </p>
    </main>
{:else if recipe && cooking}
    <main>
        {#key recipe.id}
            <CookMode {recipe} {offline} bind:servings={desiredServings}
                      exitCookMode={() => void goto(`/offline?recipe=${recipe.id}${portionQuery}`)}/>
        {/key}
    </main>
{:else if recipe}
    <main class="page-shell space-y-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] sm:pt-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <Button href="/offline" variant="ghost" class="-ml-2 h-auto min-h-11 max-w-full whitespace-normal text-muted-foreground hover:text-foreground has-[>svg]:px-2">
                <ChevronLeft class="size-4"/>
                {m['offline.savedRecipes']()}
            </Button>
            {#if offline}
                <span class="inline-flex min-h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium text-muted-foreground">
                    <WifiOff class="size-3.5 text-primary"/>
                    {m['offline.title']()}
                </span>
            {/if}
        </div>
        <div class="w-full lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-8">
            <h1 class="text-2xl font-semibold leading-tight tracking-tight wrap-anywhere sm:text-3xl xl:text-4xl">{recipe.title}</h1>
            <div class="mt-3 flex flex-wrap items-center gap-2 lg:col-start-1">
                <span class="inline-flex min-h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] font-medium">
                    <Users class="size-3.5 text-primary"/>
                    {m['recipe.common.servingsCount']({count: desiredServings ?? recipe.servings})}
                </span>
            </div>
            <div class="mt-4 flex lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start">
                <Button class="flex-1 sm:flex-none" href={`/offline?recipe=${recipe.id}&cook=1${portionQuery}`} size="lg">
                    <ChefHat class="size-4"/>
                    {m['recipe.cookMode.title']()}
                </Button>
            </div>
            {#if recipe.description}
                <p class="mt-3 max-w-[70ch] text-[15px] leading-relaxed whitespace-pre-line wrap-anywhere text-muted-foreground sm:text-base lg:col-span-2">
                    {recipe.description}
                </p>
            {/if}
        </div>
        {#key recipe.id}
            <RecipeBody {recipe} bind:desiredServings/>
        {/key}
    </main>
{:else}
    <main class="flex min-h-dvh flex-col items-center justify-center gap-5 px-4 py-12 text-center sm:px-6">
        <div class="grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary">
            {#if offline}<WifiOff class="size-7"/>{:else}<BookOpen class="size-7"/>{/if}
        </div>
        <div class="max-w-sm space-y-2">
            <h1 class="page-title">{offline ? m['offline.title']() : m['offline.savedRecipes']()}</h1>
            {#if requested}
                <p role="status" class="text-sm leading-relaxed text-muted-foreground">{m['offline.missing']()}</p>
            {:else if recipes.length === 0}
                <p class="text-sm leading-relaxed text-muted-foreground">{m['offline.text']()}</p>
            {/if}
        </div>
        {#if recipes.length}
            <ul aria-label={m['offline.savedRecipes']()} class="w-full max-w-xl divide-y divide-border/60 rounded-2xl border bg-card p-2">
                {#each recipes as item (item.id)}
                    <li class="flex items-center gap-2 py-1 text-left first:pt-0 last:pb-0">
                        <a class="flex min-h-12 min-w-0 flex-1 items-center rounded-lg px-2.5 py-2 text-sm leading-relaxed font-medium wrap-anywhere transition-colors hover:bg-accent/50 sm:text-base"
                           href={`/offline?recipe=${item.id}`}>
                            {item.title}
                        </a>
                        <Button aria-label={`${m['offline.removeRecipe']()} · ${item.title}`} title={m['offline.removeRecipe']()}
                                class="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:w-auto sm:px-3"
                                size="icon" variant="ghost" onclick={() => removeCopy(item.id)}>
                            <Trash2 class="size-4"/>
                            <span class="hidden sm:inline">{m['offline.removeRecipe']()}</span>
                        </Button>
                    </li>
                {/each}
            </ul>
        {/if}
        <Button data-sveltekit-reload href="/" variant="outline" class="h-11">
            {#if offline}
                <RefreshCw class="size-4"/>{m['offline.retry']()}
            {:else}
                <Home class="size-4"/>{m['error.home']()}
            {/if}
        </Button>
    </main>
{/if}
