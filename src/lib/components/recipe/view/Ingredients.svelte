<script lang="ts">
    import * as Card from "$lib/components/ui/card";
    import * as Dialog from "$lib/components/ui/dialog";
    import type {OfflineRecipe} from "$lib/offline-recipes";
    import {m} from "$lib/paraglide/messages";
    import {parseServings} from "$lib/servings";
    import IngredientList from "./IngredientList.svelte";
    import ServingsControl from "./ServingsControl.svelte";

    let {servings, ingredients, desiredServings = $bindable(), inDialog = false}: {
        servings: number;
        ingredients: OfflineRecipe["ingredients"];
        desiredServings?: number;
        inDialog?: boolean;
    } = $props();

    const displayedServings = $derived(desiredServings ?? servings);
    let draft = $derived<number | undefined>(displayedServings);

    // Keep the last valid quantities on screen while the user clears and retypes the number.
    function enterServings(value: number | undefined) {
        draft = value;
        const next = parseServings(value);
        if (next !== undefined) desiredServings = next;
    }
</script>

{#snippet controls()}
    <ServingsControl bind:value={() => draft, enterServings} onblur={() => draft = displayedServings}/>
{/snippet}

{#snippet items()}
    <IngredientList {ingredients} {servings} desiredServings={displayedServings}/>
{/snippet}

{#if inDialog}
    <Dialog.Header>
        <Dialog.Title>{m["recipe.common.ingredients"]()}</Dialog.Title>
    </Dialog.Header>
    <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <Dialog.Description aria-live="polite" aria-atomic="true">
            {m["recipe.common.forServings"]({count: displayedServings})}
        </Dialog.Description>
        {@render controls()}
    </div>
    {@render items()}
{:else}
    <Card.Root class="w-full">
        <Card.Header class="flex flex-wrap items-center justify-between gap-2 border-b border-border/60">
            <Card.Title class="flex min-w-0 flex-col gap-1">
                <h2 class="text-base font-semibold">{m["recipe.common.ingredients"]()}</h2>
                <p aria-live="polite" aria-atomic="true" class="text-sm font-normal text-muted-foreground">
                    {m["recipe.common.forServings"]({count: displayedServings})}
                </p>
            </Card.Title>
            {@render controls()}
        </Card.Header>
        <Card.Content>
            {@render items()}
        </Card.Content>
    </Card.Root>
{/if}
