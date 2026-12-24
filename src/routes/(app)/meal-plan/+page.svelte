<script lang="ts">
    import {onMount, tick} from "svelte";
    import {MediaQuery} from "svelte/reactivity";
    import {goto} from "$app/navigation";
    import {page} from "$app/state";
    import {ChevronLeft, ChevronRight, Clock, Pencil, Plus, ShoppingCart, Trash2, X} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import type {PageProps} from "./$types";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import CalendarDialog from "$lib/components/meal-plan/CalendarDialog.svelte";
    import PlanDialog from "$lib/components/meal-plan/PlanDialog.svelte";
    import RecipePicker from "$lib/components/recipe/widgets/RecipePicker.svelte";
    import ShoppingList from "$lib/components/meal-plan/ShoppingList.svelte";
    import {addDays, daysOfWeek, localDate, startOfWeek} from "$lib/components/meal-plan/week";
    import RecipeImage from "$lib/components/recipe/widgets/RecipeImage.svelte";
    import {Button} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import {addToMealPlan, getMealPlan, removeFromMealPlan} from "$lib/functions/meal-plan.remote";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime.js";
    import {servingsQuery} from "$lib/servings";
    import type {Recipe} from "$lib/server/db/recipe";

    type Entry = Awaited<ReturnType<typeof getMealPlan>>[number];

    const {data}: PageProps = $props();
    const desktop = new MediaQuery("(min-width: 64rem)");
    const range = $derived(new Intl.DateTimeFormat(getLocale(), {month: "short", day: "numeric", year: "numeric"}));
    let today = $state(localDate(new Date()));
    const monday = $derived(startOfWeek(page.url.searchParams.get("week"), today));
    const days = $derived(daysOfWeek(monday));
    const weekLabel = $derived(range.formatRange(monday, addDays(monday, 6)));

    let entries = $state<Entry[]>([]);
    let ready = $state(false);
    let loading = $state(true);
    let loadFailed = $state(false);
    let removing = $state<number | null>(null);
    let loadVersion = 0;
    let focusToday = false;
    let shoppingRevision = $state(0);
    let panel = $state<"recipes" | "shopping" | null>(null);
    let planner: ReturnType<typeof PlanDialog>;
    let picker = $state<ReturnType<typeof RecipePicker>>();
    let dragging = $state<Recipe | null>(null);
    let hoveredDate = $state("");

    onMount(() => { ready = true; });

    $effect(() => {
        if (!desktop.current && panel === "recipes") panel = null;
    });

    async function loadPlan(refresh = false) {
        const version = ++loadVersion;
        if (!refresh) loading = true;
        loadFailed = false;
        try {
            const result = await getMealPlan({startDate: days[0].date, endDate: days[6].date}).run();
            if (version === loadVersion) entries = result;
        } catch {
            if (version === loadVersion) loadFailed = true;
        } finally {
            if (version === loadVersion) {
                loading = false;
                if (focusToday && !loadFailed) {
                    focusToday = false;
                    await tick();
                    document.getElementById(`day-${today}`)?.focus();
                }
            }
        }
    }

    $effect(() => {
        days;
        data.userId;
        queueMicrotask(() => loadPlan());
    });

    function changeWeek(direction: -1 | 0 | 1) {
        today = localDate(new Date());
        const url = new URL(page.url);
        const next = direction === 0 ? startOfWeek(null, today) : addDays(monday, direction * 7);
        const current = next.getTime() === startOfWeek(null, today).getTime();
        if (current) url.searchParams.delete("week");
        else url.searchParams.set("week", localDate(next));
        if (url.search !== page.url.search) {
            focusToday = direction === 0 && panel !== "shopping";
            void goto(url, {noScroll: true, keepFocus: true, replaceState: true});
        } else if (direction === 0 && panel !== "shopping") {
            document.getElementById(`day-${today}`)?.focus();
        }
    }

    function planChanged() {
        shoppingRevision++;
        void loadPlan(true);
    }

    async function undoRemove(entry: Entry) {
        try {
            await addToMealPlan({recipeId: entry.recipeId, date: entry.date, servings: entry.servings ?? undefined});
            planChanged();
        } catch {
            toast.error(m["mealPlan.error.add"]());
        }
    }

    async function remove(entry: Entry) {
        if (removing !== null) return;
        removing = entry.id;
        try {
            await removeFromMealPlan({mealPlanId: entry.id});
            entries = entries.filter(item => item.id !== entry.id);
            shoppingRevision++;
            toast.success(m["mealPlan.removed"](), {
                action: {label: m["mealPlan.undo"](), onClick: () => undoRemove(entry)}
            });
            await tick();
            document.getElementById(`add-${entry.date}`)?.focus({preventScroll: true});
        } catch {
            toast.error(m["mealPlan.error.remove"]());
        } finally {
            removing = null;
        }
    }

    async function toggleRecipes(button: HTMLElement) {
        if (!desktop.current) {
            button.focus({preventScroll: true});
            planner.choose();
            return;
        }
        panel = panel === "recipes" ? null : "recipes";
        await tick();
        picker?.focusSearch();
    }

    async function toggleShopping() {
        panel = panel === "shopping" ? null : "shopping";
        await tick();
        document.getElementById("shopping-title")?.focus({preventScroll: true});
    }

    function handleEscape(event: KeyboardEvent) {
        const target = event.target;
        if (event.key !== "Escape" || event.defaultPrevented || !panel || !(target instanceof Element)) return;
        if (!target.closest("#recipe-picker, #shopping-list") || target.closest('[role="combobox"][aria-expanded="true"]')) return;
        if (target instanceof HTMLInputElement && target.type === "search" && target.value) return;
        closePanel();
    }

    function closePanel() {
        document.getElementById(panel === "recipes" ? "toggle-recipes" : "toggle-shopping")?.focus();
        panel = null;
    }

    function drop(event: DragEvent, date: string) {
        event.preventDefault();
        if (dragging && event.dataTransfer?.getData("text/plain") === String(dragging.id)) {
            document.getElementById(`add-${date}`)?.focus({preventScroll: true});
            planner.plan(dragging, date);
        }
        hoveredDate = "";
        dragging = null;
    }
</script>

<svelte:head>
    <title>{m["mealPlan.title"]()} · Cookify</title>
</svelte:head>
<svelte:window onfocus={() => today = localDate(new Date())} onkeydown={handleEscape}/>

<div class="flex flex-col gap-4 sm:gap-5">
    <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:gap-3">
        <h1 class="page-title max-[18rem]:text-xl max-[14rem]:text-lg">{m["mealPlan.title"]()}</h1>
        <CalendarDialog disabled={!ready}/>
        <div class="col-span-full flex min-w-0 items-center gap-2 max-[20rem]:flex-col max-[20rem]:items-stretch md:col-span-1">
            <div class="flex min-w-0 flex-1 items-center justify-between gap-1 rounded-xl border bg-card p-0.5 sm:flex-initial sm:gap-3">
                <Button
                    aria-label={m["mealPlan.previousWeek"]()} class="size-11" size="icon" variant="ghost"
                    disabled={!ready || addDays(monday, -7).getFullYear() < 1} onclick={() => changeWeek(-1)}
                >
                    <ChevronLeft class="size-5"/>
                </Button>
                <p class="min-w-0 text-center text-xs font-medium text-balance tabular-nums min-[23.4375rem]:text-sm" aria-live="polite" aria-atomic="true">{weekLabel}</p>
                <Button
                    aria-label={m["mealPlan.nextWeek"]()} class="size-11" size="icon" variant="ghost"
                    disabled={!ready || addDays(monday, 7).getFullYear() >= 9999} onclick={() => changeWeek(1)}
                >
                    <ChevronRight class="size-5"/>
                </Button>
            </div>
            <Button
                class="h-11 shrink-0 whitespace-nowrap" size="sm" variant="outline"
                disabled={!ready || (panel === "shopping" && days.some(day => day.date === today))} onclick={() => changeWeek(0)}
            >
                {m["mealPlan.today"]()}
            </Button>
        </div>

        <div class="col-span-full flex min-w-0 gap-2 max-[17rem]:flex-col md:col-span-1">
            <Button
                id="toggle-recipes"
                aria-controls={panel === "recipes" ? "recipe-picker" : undefined}
                aria-expanded={desktop.current ? panel === "recipes" : undefined}
                aria-haspopup={desktop.current ? undefined : "dialog"}
                aria-label={panel === "recipes" && desktop.current ? m["mealPlan.closeRecipes"]() : m["mealPlan.addRecipes"]()}
                class="h-auto min-h-11 min-w-0 flex-auto whitespace-normal max-sm:gap-1.5 max-sm:text-[0.8125rem] max-sm:has-[>svg]:px-2 lg:flex-none"
                variant={panel ? "outline" : "default"}
                disabled={loading || loadFailed}
                onclick={event => toggleRecipes(event.currentTarget)}
            >
                {#if panel === "recipes" && desktop.current}
                    <X class="size-4" aria-hidden="true"/>{m["mealPlan.closeRecipes"]()}
                {:else}
                    <Plus class="size-4" aria-hidden="true"/>
                    <span class="min-[23.4375rem]:hidden">{m["mealPlan.shortAdd"]()}</span>
                    <span class="hidden min-[23.4375rem]:inline">{m["mealPlan.addRecipes"]()}</span>
                {/if}
            </Button>
            <Button
                id="toggle-shopping"
                disabled={!ready}
                aria-controls={panel === "shopping" ? "shopping-list" : undefined}
                aria-expanded={panel === "shopping"}
                class="h-auto min-h-11 min-w-0 flex-auto whitespace-normal max-sm:gap-1.5 max-sm:text-[0.8125rem] max-sm:has-[>svg]:px-2 lg:flex-none"
                variant={panel === "shopping" ? "default" : "outline"}
                onclick={toggleShopping}
            >
                <ShoppingCart class="size-4" aria-hidden="true"/>
                {m["mealPlan.shoppingList"]()}
            </Button>
        </div>
    </header>

    <div class="flex items-start gap-5">
        {#if desktop.current && panel === "recipes"}
            <section id="recipe-picker" aria-label={m["mealPlan.selectRecipe"]()} class="sticky top-24 grid w-80 shrink-0 gap-3 rounded-2xl border bg-card p-4 xl:w-[22rem]">
                <div>
                    <div class="flex items-center justify-between gap-2">
                        <h2 class="text-base font-semibold">{m["mealPlan.selectRecipe"]()}</h2>
                        <Button variant="ghost" size="icon" class="size-11" aria-label={m["actions.close"]()} onclick={closePanel}><X/></Button>
                    </div>
                    <p class="text-sm text-muted-foreground">{m["mealPlan.dragHint"]()}</p>
                </div>
                <RecipePicker
                    bind:this={picker}
                    userId={data.userId}
                    onSelect={recipe => planner.plan(recipe)}
                    onDrag={recipe => { dragging = recipe; hoveredDate = ""; }}
                />
            </section>
        {/if}

        <div class="@container/agenda min-w-0 flex-1 space-y-2 {panel === 'shopping' ? 'hidden lg:block' : ''}">
            {#if loading}
                <div role="status" class="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
                    <Spinner aria-hidden="true"/>{m.loading()}
                </div>
            {:else if loadFailed}
                <ErrorState message={m["mealPlan.error.load"]()} onRetry={() => loadPlan()}/>
            {:else}
                {#each days as {name, day, date, label} (date)}
                    {@const meals = entries.filter(entry => entry.date === date)}
                    {@const current = date === today}
                    <section
                        id={`day-${date}`}
                        tabindex="-1"
                        aria-label={label}
                        class="relative grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 rounded-xl border px-2 py-1.5 transition-colors sm:min-h-[4.75rem] sm:grid-cols-[10.5rem_minmax(0,1fr)_auto] sm:gap-x-3 sm:px-3 sm:py-2 {current ? 'border-primary/50 bg-primary/5' : 'bg-card/60'} {hoveredDate === date ? 'ring-2 ring-primary' : ''}"
                        ondragover={event => {
                            if (!dragging) return;
                            event.preventDefault();
                            hoveredDate = date;
                        }}
                        ondragleave={event => {
                            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hoveredDate = "";
                        }}
                        ondrop={event => drop(event, date)}
                    >
                        <h2 class="col-start-1 row-start-1 min-w-0 pl-1 text-sm font-semibold sm:border-r">
                            <time datetime={date} aria-current={current ? "date" : undefined} class="flex items-center gap-2 sm:gap-3">
                                <span class="grid size-8 shrink-0 max-[16rem]:size-[1.65rem] place-items-center rounded-full tabular-nums sm:size-10 sm:text-base {current ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}">{day}</span>
                                <span class={current ? "text-primary" : ""}>{name}</span>
                            </time>
                        </h2>
                        {#if meals.length}
                            <ul class="col-span-full row-start-2 min-w-0 divide-y border-t sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:border-0">
                                {#each meals as entry (entry.id)}
                                    {@const recipe = entry.recipe}
                                    {@const portions = m["recipe.common.servingsCount"]({count: entry.servings ?? recipe.servings})}
                                    <li class="flex min-w-0 items-center gap-0.5 py-1 sm:gap-1">
                                        <a
                                            href={`/recipe/${recipe.id}${servingsQuery(entry.servings ?? undefined)}`}
                                            class="group flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg py-1 transition-colors hover:bg-accent/60 sm:gap-3 sm:px-1"
                                        >
                                            <span class="size-11 shrink-0 overflow-hidden rounded-lg bg-muted max-[16rem]:hidden">
                                                <RecipeImage image={recipe.image}/>
                                            </span>
                                            <span class="min-w-0">
                                                <span id={`meal-${entry.id}`} class="block text-sm font-medium wrap-anywhere group-hover:text-primary">{recipe.title}</span>
                                                <span class="mt-0.5 block text-xs wrap-anywhere text-muted-foreground @min-[44rem]/agenda:hidden">{portions}</span>
                                                <span class="mt-0.5 hidden items-center gap-1 text-xs text-muted-foreground @min-[44rem]/agenda:flex">
                                                    <Clock class="size-3.5" aria-hidden="true"/>{m["recipe.common.duration"]({count: recipe.cookingTime})}
                                                </span>
                                            </span>
                                        </a>
                                        <Button
                                            aria-label={`${m["mealPlan.planServings"]()} · ${portions}`}
                                            aria-describedby={`meal-${entry.id}`}
                                            title={m["mealPlan.planServings"]()}
                                            aria-haspopup="dialog"
                                            variant="ghost"
                                            size="icon"
                                            class="size-11 text-muted-foreground @min-[44rem]/agenda:w-auto @min-[44rem]/agenda:px-3"
                                            onclick={event => {
                                                event.currentTarget.focus({preventScroll: true});
                                                planner.plan(recipe, date, true);
                                            }}
                                        >
                                            <Pencil class="size-4" aria-hidden="true"/>
                                            <span class="hidden @min-[44rem]/agenda:inline">{portions}</span>
                                        </Button>
                                        <Button
                                            aria-label={m["mealPlan.removeRecipe"]({title: recipe.title})}
                                            title={m["mealPlan.removeRecipe"]({title: recipe.title})}
                                            variant="ghost"
                                            size="icon"
                                            class="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                            disabled={removing !== null}
                                            onclick={() => remove(entry)}
                                        >
                                            {#if removing === entry.id}<Spinner aria-label={m.loading()}/>{:else}<Trash2 class="size-4"/>{/if}
                                        </Button>
                                    </li>
                                {/each}
                            </ul>
                        {/if}
                        <button
                            id={`add-${date}`}
                            type="button"
                            aria-label={m["mealPlan.addForDay"]({date: label})}
                            title={m["mealPlan.addForDay"]({date: label})}
                            aria-haspopup="dialog"
                            class="row-start-1 flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg text-sm font-medium transition-colors hover:bg-primary/10 hover:text-primary {meals.length ? 'col-start-2 text-muted-foreground sm:col-start-3' : 'col-start-2 px-2 text-primary after:absolute after:inset-0 sm:col-end-4 sm:justify-start'}"
                            onclick={event => {
                                event.currentTarget.focus({preventScroll: true});
                                planner.choose(date);
                            }}
                        >
                            <Plus class="size-4 shrink-0" aria-hidden="true"/>
                            {#if !meals.length}
                                <span class="max-[19rem]:sr-only">{dragging ? m["mealPlan.dropHere"]() : m["mealPlan.shortAdd"]()}</span>
                            {/if}
                        </button>
                    </section>
                {/each}
            {/if}
        </div>

        {#if panel === "shopping"}
            <ShoppingList weekStart={days[0].date} planRevision={shoppingRevision} onClose={closePanel}/>
        {/if}
    </div>

    <PlanDialog bind:this={planner} userId={data.userId} {entries} {days} {today} {weekLabel} onSaved={planChanged}/>
</div>
