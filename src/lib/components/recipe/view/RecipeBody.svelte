<script lang="ts">
    import type {Snippet} from "svelte";
    import type {OfflineRecipe} from "$lib/offline-recipes";
    import Ingredients from "./Ingredients.svelte";
    import Preparation from "./Preparation.svelte";
    import Tips from "./Tips.svelte";

    let {recipe, desiredServings = $bindable(), children}: {
        recipe: Pick<OfflineRecipe, "ingredients" | "servings" | "steps" | "tips">;
        desiredServings?: number;
        children?: Snippet;
    } = $props();
</script>

<div class="grid grid-cols-1 items-start gap-4 sm:gap-6 md:grid-cols-[minmax(20rem,1fr)_minmax(0,1.3fr)] lg:grid-cols-[minmax(21rem,1fr)_minmax(0,2fr)] lg:gap-8">
    <Ingredients ingredients={recipe.ingredients} servings={recipe.servings} bind:desiredServings/>
    <div class="min-w-0">
        <Preparation steps={recipe.steps}/>
        <Tips tips={recipe.tips}/>
        {@render children?.()}
    </div>
</div>
