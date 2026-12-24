<script lang="ts">
    import {tick} from "svelte";
    import {CalendarDays, ChevronLeft} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Label} from "$lib/components/ui/label";
    import {Spinner} from "$lib/components/ui/spinner";
    import ServingsControl from "$lib/components/recipe/view/ServingsControl.svelte";
    import {addToMealPlan, getMealPlan, updateMealPlanServings} from "$lib/functions/meal-plan.remote";
    import {m} from "$lib/paraglide/messages";
    import type {Recipe} from "$lib/server/db/recipe";
    import {parseServings} from "$lib/servings";
    import RecipePicker from "$lib/components/recipe/widgets/RecipePicker.svelte";
    import type {daysOfWeek} from "./week";

    type Meal = Pick<Recipe, "id" | "title" | "servings">;
    const {userId, entries, days, today, weekLabel, onSaved}: {
        userId: string;
        entries: Awaited<ReturnType<typeof getMealPlan>>;
        days: ReturnType<typeof daysOfWeek>;
        today: string;
        weekLabel: string;
        onSaved: () => void;
    } = $props();

    let open = $state(false);
    let picker = $state(false);
    let editing = $state(false);
    let selected = $state<Meal>();
    let fixedDate = $state<string>();
    let selectedDate = $state("");
    let servings = $state<number>();
    let saving = $state(false);
    let error = $state("");
    let title: HTMLDivElement | null = $state(null);
    let lastChoice: HTMLElement | null = null;

    const day = $derived(days.find(day => day.date === selectedDate));
    const existing = $derived(entries.find(entry => entry.date === selectedDate && entry.recipeId === selected?.id));

    // Day-first and recipe-first entry points lead to the same form.
    export function choose(date?: string) {
        if (saving) return;
        picker = true;
        editing = false;
        selected = undefined;
        fixedDate = date;
        selectedDate = date ?? days.find(day => day.date === today)?.date ?? days[0].date;
        error = "";
        open = true;
    }

    export function plan(recipe: Meal, date?: string, edit = false) {
        if (saving) return;
        choose(date);
        picker = false;
        editing = edit;
        selectRecipe(recipe);
    }

    function selectRecipe(recipe: Meal) {
        lastChoice = document.activeElement as HTMLElement | null;
        selected = recipe;
        servings = parseServings(existing?.servings ?? recipe.servings) ?? 1;
        if (picker) void tick().then(() => title?.focus());
    }

    async function backToRecipes() {
        selected = undefined;
        error = "";
        await tick();
        lastChoice?.focus();
    }

    function changeDay(date: string) {
        const previous = existing;
        selectedDate = date;
        error = "";
        if (previous || existing) servings = parseServings(existing?.servings ?? selected?.servings) ?? 1;
    }

    async function save(event: SubmitEvent) {
        event.preventDefault();
        const count = parseServings(servings);
        if (!selected || !day || !count || saving) return;
        saving = true;
        error = "";
        try {
            if (existing) {
                await updateMealPlanServings({mealPlanId: existing.id, servings: count});
            } else {
                await addToMealPlan({recipeId: selected.id, date: day.date, servings: count});
            }
            open = false;
            toast.success(m["mealPlan.saved"](), {id: "meal-plan-saved"});
            onSaved();
        } catch {
            if (open) {
                error = m["mealPlan.error.add"]();
                await tick();
                document.getElementById("plan-error")?.focus();
            } else {
                toast.error(m["mealPlan.error.add"]());
            }
        } finally {
            saving = false;
        }
    }
</script>

<Dialog.Root bind:open>
    <Dialog.Content
        onOpenAutoFocus={event => {
            if (selected || window.matchMedia("(pointer: coarse)").matches) {
                event.preventDefault();
                title?.focus();
            }
        }}
    >
        <Dialog.Header>
            <Dialog.Title tabindex={-1} bind:ref={title} class="outline-none">
                {selected ? m["mealPlan.planServings"]() : m["mealPlan.selectRecipe"]()}
            </Dialog.Title>
            <Dialog.Description class="wrap-anywhere">
                {selected?.title ?? (fixedDate ? day?.label : weekLabel)}
            </Dialog.Description>
        </Dialog.Header>
        {#if picker}
            <div class:hidden={!!selected} class="min-w-0">
                <RecipePicker {userId} onSelect={selectRecipe}/>
            </div>
        {/if}
        {#if selected}
            <form class="grid min-w-0 gap-4" onsubmit={save}>
                {#if fixedDate}
                    <p class="flex items-center justify-center gap-2 text-sm font-medium sm:justify-start">
                        <CalendarDays class="size-4 shrink-0 text-primary" aria-hidden="true"/>
                        {day?.label}
                    </p>
                {:else}
                    <fieldset class="min-w-0">
                        <legend class="mb-2 text-sm font-medium">
                            {m["mealPlan.dayLabel"]()}
                            <span class="ml-1.5 text-xs font-normal text-muted-foreground">{weekLabel}</span>
                        </legend>
                        <div class="grid grid-cols-7 gap-0.5 min-[380px]:gap-1">
                            {#each days as option}
                                <label>
                                    <input
                                        class="peer sr-only"
                                        type="radio"
                                        name="day"
                                        aria-label={option.label}
                                        value={option.date}
                                        checked={selectedDate === option.date}
                                        disabled={saving}
                                        onchange={() => changeDay(option.date)}
                                    />
                                    <span class="flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors hover:bg-accent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                                        <span class="text-xs font-medium">{option.name.slice(0, 2)}</span>
                                        {option.day}
                                    </span>
                                </label>
                            {/each}
                        </div>
                    </fieldset>
                {/if}
                {#if existing && !editing}
                    <p role="status" class="rounded-lg bg-primary/10 px-3 py-2 text-sm">{m["mealPlan.alreadyPlanned"]()}</p>
                {/if}
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <Label for="planned-servings">{m["recipe.form.details.servingsLabel"]()}</Label>
                    <ServingsControl id="planned-servings" label={m["mealPlan.planServings"]()} bind:value={servings} disabled={saving}/>
                </div>
                {#if error}
                    <p id="plan-error" tabindex="-1" role="alert" class="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
                {/if}
                <Dialog.Footer>
                    {#if picker}
                        <Button variant="outline" onclick={backToRecipes} disabled={saving}>
                            <ChevronLeft class="size-4" aria-hidden="true"/>{m["mealPlan.back"]()}
                        </Button>
                    {:else}
                        <Dialog.Close class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                    {/if}
                    <Button type="submit" disabled={saving}>
                        {#if saving}<Spinner aria-label={m.loading()}/>{/if}
                        {m["actions.save"]()}
                    </Button>
                </Dialog.Footer>
            </form>
        {/if}
    </Dialog.Content>
</Dialog.Root>
