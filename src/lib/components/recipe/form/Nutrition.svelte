<script lang="ts">
    import {ChartPie, ChevronDown} from "lucide-svelte";
    import {Label} from "$lib/components/ui/label";
    import {Input} from "$lib/components/ui/input";
    import {m} from "$lib/paraglide/messages";
    import type {AiNutrition} from "$lib/types/ai";

    const {values}: {values?: AiNutrition | null} = $props();
    let panel: HTMLDetailsElement;
    const fields = [
        ["calories", m["recipe.form.nutrition.calories"]()],
        ["protein", m["recipe.form.nutrition.protein"]()],
        ["carbs", m["recipe.form.nutrition.carbs"]()],
        ["fat", m["recipe.form.nutrition.fat"]()],
        ["fiber", m["recipe.form.nutrition.fiber"]()]
    ] as const;
    const filled = $derived(!!values && Object.values(values).some(value => value != null));

    function revealInvalid(event: Event & {currentTarget: HTMLInputElement}) {
        if (panel.open) return;
        // WebKit needs a layout pass after expanding before it can focus the invalid field.
        event.preventDefault();
        panel.open = true;
        const field = event.currentTarget;
        if (field.form?.querySelector("input:invalid, select:invalid, textarea:invalid") === field) {
            requestAnimationFrame(() => field.reportValidity());
        }
    }
</script>

<details bind:this={panel} open={filled} class="group rounded-xl border border-border/70 bg-card text-card-foreground shadow-xs">
    <summary class="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-xl p-4 text-base font-semibold hover:bg-accent/50 sm:px-6 [&::-webkit-details-marker]:hidden">
        <ChartPie class="size-5 shrink-0 text-primary" aria-hidden="true"/>
        {m["recipe.form.nutrition.title"]()}
        <ChevronDown class="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true"/>
    </summary>
    <div class="grid grid-cols-2 items-end gap-3 px-4 pb-4 sm:grid-cols-3 sm:px-6 sm:pb-6 lg:grid-cols-2">
        <p id="nutrition-hint" class="col-span-full text-xs leading-relaxed text-muted-foreground">
            {m["recipe.form.nutrition.description"]()}
        </p>
        {#each fields as [id, label]}
            <div class="flex min-w-0 flex-col gap-1.5">
                <Label for={id} class="text-xs leading-snug">{label}</Label>
                <Input {id} name={id} min="0" type="number" inputmode="numeric" value={values?.[id] ?? ""}
                       aria-describedby="nutrition-hint" oninvalid={revealInvalid}/>
            </div>
        {/each}
    </div>
</details>
