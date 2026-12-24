<script lang="ts">
    import type {OfflineRecipe} from "$lib/offline-recipes";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import {scaleIngredientQuantity} from "$lib/servings";

    const {ingredients, servings, desiredServings}: {
        ingredients: OfflineRecipe["ingredients"];
        servings: number;
        desiredServings: number;
    } = $props();

    const amounts = new Intl.NumberFormat(getLocale(), {maximumFractionDigits: 2});
</script>

{#if ingredients.length}
    <ul class="grid grid-cols-[fit-content(42%)_minmax(0,1fr)] gap-x-4 divide-y divide-border/60">
        {#each ingredients as ingredient}
            {@const amount = scaleIngredientQuantity(ingredient.quantity, servings, desiredServings)}
            <li class="col-span-full grid grid-cols-subgrid items-baseline py-3 text-[15px] leading-relaxed wrap-anywhere first:pt-0 last:pb-0">
                <span class="font-semibold tabular-nums text-primary">
                    {[amount && amounts.format(Number(amount)), ingredient.unit].filter(Boolean).join(" ")}
                </span>
                <span>{ingredient.name}</span>
            </li>
        {/each}
    </ul>
{:else}
    <p class="text-sm text-muted-foreground">{m["recipe.view.noIngredients"]()}</p>
{/if}
