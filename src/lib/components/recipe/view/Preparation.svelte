<script lang="ts">
    import * as Card from "$lib/components/ui/card";
    import type {OfflineRecipe} from "$lib/offline-recipes";
    import {m} from "$lib/paraglide/messages";

    const {steps}: {steps: OfflineRecipe["steps"]} = $props();
</script>

<Card.Root class="w-full">
    <Card.Header class="border-b border-border/60">
        <Card.Title class="flex flex-col gap-1">
            <h2 class="text-base font-semibold">{m["recipe.view.preparation.title"]()}</h2>
            <p class="text-sm font-normal text-muted-foreground">{m["recipe.view.preparation.subtitle"]()}</p>
        </Card.Title>
    </Card.Header>
    <Card.Content>
        {#if steps.length}
            <ol class="divide-y divide-border/60">
                {#each steps as step}
                    <li class="flex gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
                        <span class="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 px-1 text-xs font-semibold tabular-nums text-primary">
                            {step.number}
                        </span>
                        <p class="min-w-0 text-[15px] leading-relaxed whitespace-pre-line wrap-anywhere sm:text-base">{step.step}</p>
                    </li>
                {/each}
            </ol>
        {:else}
            <p class="text-sm text-muted-foreground">{m["recipe.cookMode.noSteps"]()}</p>
        {/if}
    </Card.Content>
</Card.Root>
