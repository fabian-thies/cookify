<script lang="ts">
    import {Check, ChefHat, ChevronDown, ChevronLeft, ChevronRight, ListChecks, RotateCcw, Timer, WifiOff, X} from "lucide-svelte";
    import {replaceState} from "$app/navigation";
    import {page} from "$app/state";
    import {onMount, tick} from "svelte";
    import {MediaQuery} from "svelte/reactivity";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import type {OfflineRecipe} from "$lib/offline-recipes";
    import CookTimers from "./CookTimers.svelte";
    import Ingredients from "./Ingredients.svelte";

    let {recipe, servings = $bindable(), exitCookMode, markCooked, offline = false}: {
        recipe: Pick<OfflineRecipe, "title" | "ingredients" | "steps" | "servings">;
        servings?: number;
        exitCookMode: () => void;
        markCooked?: () => void;
        offline?: boolean;
    } = $props();

    let currentStep = $state(0);
    let showIngredients = $state(false);
    let stepView: HTMLDivElement;
    let viewportHeight = $state(0);
    let contentHeight = $state(0);
    const compact = new MediaQuery("(max-height: 23rem)");
    let showSteps = $state(false);
    let stepDialog = $state<HTMLDivElement | null>(null);
    let timers: CookTimers;
    const steps = $derived(recipe.steps);
    const total = $derived(steps.length);
    const finished = $derived(total > 0 && currentStep >= total);
    const useStepDialog = $derived(total > 5 || (total > 1 && compact.current));
    const stepMinutes = $derived(extractMinutes(steps[currentStep]?.step));
    const numbers = new Intl.NumberFormat(getLocale());

    function rememberServings(open: boolean) {
        if (open || !servings) return;
        // A shallow URL update preserves running timers, the active step and the serving count on reload.
        const url = new URL(page.url);
        url.searchParams.set("servings", String(servings));
        replaceState(url, page.state);
    }

    function extractMinutes(text?: string) {
        const match = text?.match(/(?<![\d.,/])(\d+(?:[.,]\d+)?)\s*min(?:ute(?:s|n)?|utos?)?\b/i);
        const minutes = Number(match?.[1].replace(",", "."));
        return minutes >= 0.1 && minutes <= 999 ? minutes : null;
    }

    onMount(() => {
        let lock: WakeLockSentinel | undefined;
        let mounted = true;
        async function stayAwake() {
            if (!("wakeLock" in navigator) || document.hidden || (lock && !lock.released)) return;
            try {
                lock = await navigator.wakeLock.request("screen");
                if (!mounted) await lock.release();
            } catch {
                // Screen wake lock is optional and may be denied in low-power mode.
            }
        }
        void stayAwake();
        document.addEventListener("visibilitychange", stayAwake);
        return () => {
            mounted = false;
            document.removeEventListener("visibilitychange", stayAwake);
            void lock?.release();
        };
    });

    async function goToStep(index: number) {
        if (index < 0 || index > total || index === currentStep) return;
        currentStep = index;
        if (finished) markCooked?.();
        await tick();
        if (stepView) stepView.scrollTop = 0;
    }

    function onKeydown(event: KeyboardEvent) {
        if (showIngredients || showSteps || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.repeat || event.target instanceof HTMLInputElement) return;
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            void goToStep(currentStep + (event.key === "ArrowRight" ? 1 : -1));
        }
    }
</script>

<svelte:window onkeydown={onKeydown}/>

<div class="cook-screen fixed inset-x-0 z-50 grid grid-cols-1 grid-rows-[auto_minmax(9rem,1fr)_auto] overflow-y-auto bg-background">
    <div class="safe-insets border-b bg-card">
        <div class="flex items-center justify-between gap-2 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-5">
            <div class="flex min-w-0 items-center gap-2 sm:gap-3">
                <ChefHat class="size-5 shrink-0 text-primary sm:size-6"/>
                <h1 class="truncate text-base font-semibold sm:text-lg" title={recipe.title}>{recipe.title}</h1>
                {#if offline}
                    <span title={m["offline.title"]()} class="text-muted-foreground">
                        <WifiOff class="size-4"/>
                        <span class="sr-only">{m["offline.title"]()}</span>
                    </span>
                {/if}
            </div>
            <div class="flex shrink-0 items-center gap-1.5">
                <Dialog.Root bind:open={showIngredients} onOpenChange={rememberServings}>
                    <Dialog.Trigger aria-label={m["recipe.cookMode.ingredients"]()} title={m["recipe.cookMode.ingredients"]()}
                                    class={buttonVariants({variant: "ghost", size: "icon", class: "size-11 sm:w-auto sm:px-3"})}>
                        <ListChecks class="size-5 sm:size-4"/>
                        <span class="hidden sm:inline">{m["recipe.cookMode.ingredients"]()}</span>
                    </Dialog.Trigger>
                    <Dialog.Content>
                        <Ingredients inDialog ingredients={recipe.ingredients} servings={recipe.servings} bind:desiredServings={servings}/>
                    </Dialog.Content>
                </Dialog.Root>
                <Button aria-label={m["recipe.cookMode.exit"]()} title={m["recipe.cookMode.exit"]()}
                        variant="outline" size="icon" class="size-11 sm:w-auto sm:px-3" onclick={exitCookMode}>
                    <X class="size-5 sm:size-4"/>
                    <span class="hidden sm:inline">{m["recipe.cookMode.exit"]()}</span>
                </Button>
            </div>
        </div>
        <div class="h-1 w-full bg-border">
            <div class="h-full rounded-r-full bg-primary motion-safe:transition-[width] motion-safe:duration-300"
                 style:width={`${total ? (Math.min(currentStep + 1, total) / total) * 100 : 0}%`}></div>
        </div>
    </div>

    <div class="cook-workspace safe-insets grid min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)_auto]">
        <div class="flex min-h-0 min-w-0 flex-col items-center px-4 sm:px-6">
            <!-- svelte-ignore a11y_no_noninteractive_tabindex (Only overflowing instructions enter the tab order for keyboard scrolling.) -->
            <div bind:this={stepView} bind:clientHeight={viewportHeight}
                 class="flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto overscroll-contain focus-visible:-outline-offset-2"
                 tabindex={contentHeight > viewportHeight ? 0 : undefined} role="region"
                 aria-label={m["recipe.view.preparation.title"]()} aria-live="polite" aria-atomic="true">
                {#if finished}
                    <div bind:clientHeight={contentHeight} class="my-auto w-full max-w-xl shrink-0 py-3 text-center">
                        <ChefHat class="mx-auto mb-2 size-10 text-primary"/>
                        <h2 class="mb-1 text-2xl font-semibold tracking-tight sm:text-3xl">{m["recipe.cookMode.finish"]()}</h2>
                        <p class="mb-4 wrap-anywhere text-muted-foreground">{recipe.title}</p>
                        <Button variant="outline" class="h-11" onclick={() => goToStep(0)}>
                            <RotateCcw class="size-4"/>
                            {m["recipe.cookMode.restart"]()}
                        </Button>
                    </div>
                {:else if total}
                    {@const stepTitle = m["recipe.cookMode.step"]({current: currentStep + 1, total})}
                    <div bind:clientHeight={contentHeight} class="step-content my-auto w-full max-w-2xl shrink-0 py-3 sm:py-5">
                        <h2 class="mb-3 text-center text-sm font-medium text-muted-foreground sm:mb-5">
                            {#if useStepDialog}
                                <Dialog.Root bind:open={showSteps}>
                                    <Dialog.Trigger class={buttonVariants({variant: "secondary", class: "h-11 rounded-full"})}>
                                        {stepTitle}
                                        <ChevronDown class="size-4"/>
                                    </Dialog.Trigger>
                                    <Dialog.Content bind:ref={stepDialog} onOpenAutoFocus={event => {
                                        const current = stepDialog?.querySelector<HTMLButtonElement>('[aria-current="step"]');
                                        if (current) {
                                            event.preventDefault();
                                            current.focus();
                                        }
                                    }}>
                                        <Dialog.Header>
                                            <Dialog.Title>{m["recipe.view.preparation.title"]()}</Dialog.Title>
                                            <Dialog.Description>{stepTitle}</Dialog.Description>
                                        </Dialog.Header>
                                        <ol class="divide-y divide-border/60">
                                            {#each steps as step, i}
                                                <li>
                                                    <button type="button" aria-current={i === currentStep ? "step" : undefined}
                                                            class="flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-3 text-left hover:bg-accent aria-[current=step]:bg-primary/10"
                                                            onclick={() => { showSteps = false; void goToStep(i); }}>
                                                        <span class="mt-0.5 min-w-5 shrink-0 text-sm font-semibold tabular-nums text-primary">
                                                            <span class="sr-only">{m["recipe.cookMode.step"]({current: i + 1, total})}</span>
                                                            <span aria-hidden="true">{i + 1}</span>
                                                        </span>
                                                        <span class="line-clamp-2 min-w-0 text-sm leading-relaxed wrap-anywhere">{step.step}</span>
                                                    </button>
                                                </li>
                                            {/each}
                                        </ol>
                                    </Dialog.Content>
                                </Dialog.Root>
                            {:else}
                                {stepTitle}
                            {/if}
                        </h2>
                        <p class="step-text text-xl font-medium leading-relaxed whitespace-pre-line wrap-anywhere sm:text-2xl md:text-3xl">
                            {steps[currentStep].step}
                        </p>
                        {#if stepMinutes}
                            {@const minutes = stepMinutes}
                            <div class="mt-4 flex justify-center">
                                <Button variant="secondary" class="h-auto min-h-11 max-w-full shrink whitespace-normal"
                                        onclick={() => timers.startTimer(minutes, m["recipe.cookMode.stepLabel"]({number: currentStep + 1}))}>
                                    <Timer class="size-4"/>
                                    {m["recipe.cookMode.startStepTimer"]({minutes: numbers.format(minutes)})}
                                </Button>
                            </div>
                        {/if}
                    </div>
                {:else}
                    <p class="my-auto text-center text-muted-foreground">{m["recipe.cookMode.noSteps"]()}</p>
                {/if}
            </div>
            {#if total > 1 && !useStepDialog && !finished}
                <div class="flex max-w-full shrink-0 gap-1 py-1"
                     role="group" aria-label={m["recipe.view.preparation.title"]()}>
                    {#each steps as _, i}
                        <button type="button" aria-label={m["recipe.cookMode.step"]({current: i + 1, total})}
                                aria-current={i === currentStep ? "step" : undefined}
                                class="group grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:-outline-offset-2"
                                onclick={() => goToStep(i)}>
                            <span class="grid size-8 place-items-center rounded-full group-aria-[current=step]:bg-primary group-aria-[current=step]:text-primary-foreground">
                                {i + 1}
                            </span>
                        </button>
                    {/each}
                </div>
            {/if}
        </div>

        <CookTimers bind:this={timers}/>
    </div>

    <div class="safe-insets border-t bg-card">
        <div class="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-8">
            {#if total > 0}
                <Button variant="outline" size="lg" onclick={() => goToStep(currentStep - 1)} aria-keyshortcuts="ArrowLeft" disabled={currentStep === 0}
                        class="max-w-56 flex-1 has-[>svg]:px-2 max-[17rem]:[&>svg]:hidden">
                    <ChevronLeft class="size-5"/>
                    {m["recipe.cookMode.previous"]()}
                </Button>
            {/if}
            {#if finished || total === 0}
                <Button size="lg" class="h-auto min-h-12 flex-1 px-2 whitespace-normal sm:max-w-56" onclick={exitCookMode}>
                    {m["recipe.card.view"]()}
                </Button>
            {:else}
                <Button size="lg" onclick={() => goToStep(currentStep + 1)} aria-keyshortcuts="ArrowRight" class="max-w-56 flex-1 has-[>svg]:px-2 max-[17rem]:[&>svg]:hidden">
                    {#if currentStep === total - 1}
                        {m["recipe.cookMode.complete"]()}
                        <Check class="size-5"/>
                    {:else}
                        {m["recipe.cookMode.next"]()}
                        <ChevronRight class="size-5"/>
                    {/if}
                </Button>
            {/if}
        </div>
    </div>
</div>

<style>
    .cook-screen {
        top: var(--visible-top, 0px);
        height: var(--visible-height, 100dvh);
    }

    .safe-insets {
        padding-left: env(safe-area-inset-left);
        padding-right: env(safe-area-inset-right);
    }

    @media (min-width: 35rem) and (max-height: 34rem) {
        .cook-workspace {
            grid-template-columns: minmax(0, 1fr) clamp(18rem, 45%, 22rem);
            grid-template-rows: minmax(0, 1fr);
        }
        .step-text {
            font-size: 1.25rem;
        }
    }

    @media (max-height: 23rem) {
        .step-content {
            padding-block: 0.5rem;
        }
        .step-content h2 {
            margin-bottom: 0.5rem;
        }
        .step-text {
            font-size: 1.125rem;
            line-height: 1.5;
        }
    }
</style>
