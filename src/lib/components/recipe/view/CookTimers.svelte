<script lang="ts">
    import {Clock, Pause, Play, RotateCcw, Timer, X} from "lucide-svelte";
    import {tick} from "svelte";
    import {toast} from "svelte-sonner";
    import {Button} from "$lib/components/ui/button";
    import {Input} from "$lib/components/ui/input";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import {remainingSeconds} from "$lib/timer";

    interface Countdown {
        id: number;
        remaining: number;
        duration: number;
        running: boolean;
        label: string;
        deadline: number;
    }

    let timers = $state<Countdown[]>([]);
    let customMinutes = $state<number | undefined>(5);
    let list = $state<HTMLUListElement>();
    let nextId = 0;
    const running = $derived(timers.some(timer => timer.running));
    const numbers = new Intl.NumberFormat(getLocale());

    function updateTimers() {
        const now = Date.now();
        for (const timer of timers) {
            if (!timer.running) continue;
            timer.remaining = remainingSeconds(timer.deadline, now);
            if (timer.remaining === 0) {
                timer.running = false;
                toast.success(`${m["recipe.cookMode.timerDone"]()} · ${timer.label}`);
                navigator.vibrate?.([200, 100, 200]);
            }
        }
    }

    $effect(() => {
        if (!running) return;
        const interval = setInterval(updateTimers, 250);
        document.addEventListener("visibilitychange", updateTimers);
        return () => {
            clearInterval(interval);
            document.removeEventListener("visibilitychange", updateTimers);
        };
    });

    export async function startTimer(minutes: number, label?: string) {
        const duration = Math.round(minutes * 60);
        if (!Number.isFinite(duration) || duration < 1 || minutes > 999) return;
        timers.push({
            id: nextId++,
            remaining: duration,
            duration,
            running: true,
            label: label ?? `${numbers.format(minutes)} min`,
            deadline: Date.now() + duration * 1000
        });
        await tick();
        if (list) list.scrollTop = list.scrollHeight;
    }

    function toggleTimer(timer: Countdown) {
        const wasRunning = timer.running;
        updateTimers();
        if (wasRunning) {
            timer.running = false;
        } else {
            if (timer.remaining === 0) timer.remaining = timer.duration;
            timer.deadline = Date.now() + timer.remaining * 1000;
            timer.running = true;
        }
    }

    function formatTime(seconds: number) {
        const minutes = Math.floor(seconds / 60);
        return `${minutes.toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
    }
</script>

<section class="timer-panel @container min-w-0 overflow-y-auto overscroll-contain border-t bg-card px-3 py-2" aria-label={m["recipe.cookMode.timer"]()}>
    {#if timers.length}
        <ul bind:this={list} class="active-timers mx-auto mb-2 flex max-w-4xl flex-wrap justify-center gap-1.5 overflow-y-auto overscroll-contain snap-y">
            {#each timers as timer, i (timer.id)}
                {@const done = timer.remaining === 0}
                {@const toggle = done ? m["recipe.cookMode.restartTimer"]() : timer.running ? m["recipe.cookMode.pauseTimer"]() : m["recipe.cookMode.startTimer"]()}
                <li class="flex w-full min-w-0 snap-start items-center gap-1 rounded-xl border bg-secondary/60 px-1 @sm:w-auto">
                    {#if timers.length > 1}
                        <span class="ms-1.5 shrink-0 text-xs tabular-nums text-primary">{i + 1}/{timers.length}</span>
                    {:else}
                        <Clock class="ms-2 size-4 shrink-0 text-primary"/>
                    {/if}
                    <span class="mx-1.5 min-w-0 flex-1 text-sm font-medium wrap-anywhere text-muted-foreground">{timer.label}</span>
                    <span role="timer" class="me-1 font-mono text-lg font-semibold tabular-nums {done ? 'text-primary' : ''}">
                        {formatTime(timer.remaining)}
                    </span>
                    <Button aria-label={toggle} title={toggle} class="size-11" size="icon" variant="ghost" onclick={() => toggleTimer(timer)}>
                        {#if done}
                            <RotateCcw class="size-4"/>
                        {:else if timer.running}
                            <Pause class="size-4"/>
                        {:else}
                            <Play class="size-4"/>
                        {/if}
                    </Button>
                    <Button aria-label={m["recipe.cookMode.removeTimer"]()} title={m["recipe.cookMode.removeTimer"]()}
                            class="size-11" size="icon" variant="ghost" onclick={() => timers = timers.filter(t => t.id !== timer.id)}>
                        <X class="size-4"/>
                    </Button>
                </li>
            {/each}
        </ul>
    {/if}
    <div class="mx-auto flex max-w-md flex-col items-center justify-center gap-2 @min-[55rem]:max-w-4xl @min-[55rem]:flex-row @min-[55rem]:gap-6">
        <div class="flex w-full items-center gap-2 @min-[55rem]:w-auto">
            <Timer class="hidden size-4 shrink-0 text-muted-foreground @min-[55rem]:block"/>
            <span class="hidden text-sm font-medium text-muted-foreground @min-[55rem]:block">{m["recipe.cookMode.timer"]()}</span>
            <div class="grid min-w-0 flex-1 grid-cols-5 gap-1 @sm:gap-2">
                {#each [1, 3, 5, 10, 15] as minutes}
                    <Button class="h-auto min-h-11 min-w-0 px-0 text-xs @sm:text-sm @min-[55rem]:px-3" variant="secondary" size="sm" onclick={() => startTimer(minutes)}>
                        <span>{minutes} <span class="@max-[15rem]:sr-only">min</span></span>
                    </Button>
                {/each}
            </div>
        </div>
        <form class="flex flex-wrap items-center justify-center gap-2" onsubmit={event => {
            event.preventDefault();
            if (customMinutes !== undefined) void startTimer(customMinutes);
        }}>
            <label class="flex items-center gap-2 text-sm text-muted-foreground">
                <Input type="number" inputmode="decimal" min="0.1" max="999" step="any" required
                       bind:value={customMinutes} class="h-11 w-16 px-1 text-center text-base text-foreground"/>
                <span class="sr-only @min-[18rem]:not-sr-only">{m["recipe.cookMode.setMinutes"]()}</span>
                <span class="@min-[18rem]:hidden" aria-hidden="true">min</span>
            </label>
            <Button type="submit" class="min-h-11 has-[>svg]:px-2 @sm:has-[>svg]:px-3" variant="outline" size="sm">
                <Play class="size-4"/>
                {m["recipe.cookMode.startTimer"]()}
            </Button>
        </form>
    </div>
</section>

<style>
    .timer-panel {
        max-height: 45dvh;
    }

    /* Keep entire rows visible at the bottom of the scrolling list. */
    .active-timers {
        max-height: 9.375rem;
    }

    @media (max-height: 39rem) {
        .active-timers {
            max-height: 6.125rem;
        }
    }

    @media (max-height: 23rem), (max-width: 35rem) and (max-height: 32rem) {
        .active-timers {
            max-height: 2.875rem;
        }
    }

    @media (min-width: 35rem) and (max-height: 34rem) {
        .timer-panel {
            max-height: none;
            border-top: 0;
            border-left: 1px solid var(--border);
        }
    }
</style>
