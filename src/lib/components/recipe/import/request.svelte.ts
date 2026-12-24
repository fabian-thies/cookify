import {onDestroy} from "svelte";
import {m} from "$lib/paraglide/messages";

// Closing a dialog must also cancel its pending request and any follow-up image download.
export function dialogRequest() {
    let controller = $state<AbortController>();
    let error = $state("");

    function cancel() {
        controller?.abort();
        controller = undefined;
        error = "";
    }
    onDestroy(cancel);

    return {
        get pending() { return !!controller; },
        get error() { return error; },
        set error(message: string) { error = message; },
        cancel,
        async run(action: (signal: AbortSignal) => Promise<void>, fallback: string) {
            if (controller) return;
            error = "";
            controller = new AbortController();
            const {signal} = controller;
            try {
                await action(signal);
            } catch {
                if (!signal.aborted) error = fallback;
            } finally {
                if (!signal.aborted) controller = undefined;
            }
        }
    };
}

export function aiError(status: number, fallback: string) {
    if (status === 429) return m["recipe.ai.rateLimited"]();
    if (status === 503) return m["recipe.ai.unavailable"]();
    return fallback;
}
