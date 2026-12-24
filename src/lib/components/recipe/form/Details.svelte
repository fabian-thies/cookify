<script lang="ts">
    import {Label} from "$lib/components/ui/label";
    import {Input} from "$lib/components/ui/input";
    import * as Card from "$lib/components/ui/card";
    import {m} from "$lib/paraglide/messages";
    import {SlidersHorizontal} from "lucide-svelte";
    import {DIFFICULTIES} from "$lib/constants";
    import SelectComponent from "$lib/components/ui/select/SelectComponent.svelte";
    import type {RecipeDraft} from "./draft";

    let {draft, visibility = $bindable("public")}: {draft?: RecipeDraft; visibility?: string} = $props();
    let difficulty = $derived<string>(DIFFICULTIES.find(d => draft?.difficulty?.toLowerCase().includes(d)) ?? "");

    const difficulties = [
        {value: "easy", label: m["recipe.common.difficulty.easy"]()},
        {value: "medium", label: m["recipe.common.difficulty.medium"]()},
        {value: "hard", label: m["recipe.common.difficulty.hard"]()}
    ];
    const visibilityOptions = [
        {value: "public", label: m["recipe.form.details.visibility.options.public"]()},
        {value: "private", label: m["recipe.form.details.visibility.options.private"]()}
    ];
</script>

<Card.Root class="min-w-0">
    <Card.Header class="flex items-center">
        <h2 class="flex items-center gap-2 text-lg font-semibold">
            <SlidersHorizontal class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["recipe.form.details.title"]()}
        </h2>
    </Card.Header>
    <Card.Content class="flex min-w-0 flex-col gap-4 sm:gap-5">
        <div class="grid grid-cols-2 items-end gap-3">
            <div class="flex min-w-0 flex-col gap-1.5">
                <Label for="cookTime" class="gap-1 leading-snug">{m["recipe.form.details.cookTimeLabel"]()}<span class="text-primary" aria-hidden="true">*</span></Label>
                <Input id="cookTime" min="0" name="cookTime" inputmode="numeric" placeholder={m["recipe.form.details.cookTimePlaceholder"]()}
                       required type="number" value={draft?.cookTime ?? ""}/>
            </div>
            <div class="flex min-w-0 flex-col gap-1.5">
                <Label for="servings" class="gap-1 leading-snug">{m["recipe.form.details.servingsLabel"]()}<span class="text-primary" aria-hidden="true">*</span></Label>
                <Input id="servings" min="1" name="servings" inputmode="numeric" placeholder={m["recipe.form.details.servingsPlaceholder"]()}
                       required type="number" value={draft?.servings ?? ""}/>
            </div>
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
            <Label for="difficulty" class="gap-1">{m["recipe.form.details.difficultyGroupLabel"]()}<span class="text-primary" aria-hidden="true">*</span></Label>
            <SelectComponent class="w-full" name="difficulty" groupLabel={m["recipe.form.details.difficultyGroupLabel"]()}
                    options={difficulties} placeholder={m["recipe.form.details.difficultyPlaceholder"]()}
                    bind:value={difficulty} required/>
        </div>
        <div class="flex min-w-0 flex-col gap-1.5">
            <Label for="visibility">{m["recipe.form.details.visibility.label"]()}</Label>
            <SelectComponent class="w-full" name="visibility" options={visibilityOptions}
                    placeholder={m["recipe.form.details.visibility.placeholder"]()} bind:value={visibility}/>
            <p class="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
                {visibility === "private" ? m["recipe.form.details.visibility.privateHint"]() : m["recipe.form.details.visibility.publicHint"]()}
            </p>
        </div>
    </Card.Content>
</Card.Root>
