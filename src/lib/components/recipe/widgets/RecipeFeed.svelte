<script lang="ts">
    import {onMount} from "svelte";
    import RecipeCarousel from "./RecipeCarousel.svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import type {Recipe} from "$lib/server/db/recipe";

    const {title, load, href, shuffle = false}: {
        title: string;
        load: () => Promise<Recipe[]>;
        href?: string;
        shuffle?: boolean;
    } = $props();

    let recipes = $state<Recipe[]>();
    let pending = $state(false);
    let failed = $state(false);

    async function refresh() {
        if (pending) return;
        pending = true;
        failed = false;
        try {
            recipes = await load();
        } catch {
            // Keep the previous suggestions accessible if shuffling fails.
            failed = true;
        } finally {
            pending = false;
        }
    }

    onMount(() => { queueMicrotask(refresh); });
</script>

{#if recipes?.length}
    <RecipeCarousel {recipes} {title} {href} onShuffle={shuffle ? refresh : undefined} shuffling={pending}/>
{:else if !failed && !recipes}
    <RecipeCarousel recipes={[]} {title} loading/>
{:else if failed}
    <h2 class="section-title">{title}</h2>
{/if}
{#if failed}
    <ErrorState onRetry={refresh}/>
{/if}
