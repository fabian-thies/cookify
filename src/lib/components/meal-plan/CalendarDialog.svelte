<script lang="ts">
    import {tick} from "svelte";
    import {CalendarPlus, Check, Copy, LockKeyhole, RefreshCw} from "lucide-svelte";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Input} from "$lib/components/ui/input";
    import {Spinner} from "$lib/components/ui/spinner";
    import {getCalendarFeed, rotateCalendarFeed} from "$lib/functions/meal-plan.remote";
    import {m} from "$lib/paraglide/messages";

    const {disabled}: {disabled: boolean} = $props();

    let url = $state("");
    let loading = $state(false);
    let confirming = $state(false);
    let error = $state("");
    let status = $state<"copied" | "rotated" | null>(null);
    let link: HTMLInputElement | null = $state(null);

    async function loadLink() {
        if (loading) return;
        loading = true;
        url = "";
        error = "";
        try {
            url = (await getCalendarFeed().run()).url;
        } catch {
            error = m["mealPlan.calendar.error"]();
        } finally {
            loading = false;
        }
    }

    async function copyLink() {
        status = null;
        error = "";
        try {
            await navigator.clipboard.writeText(url);
            status = "copied";
        } catch {
            link?.focus();
            link?.select();
            error = m["mealPlan.calendar.copyError"]();
        }
    }

    async function confirmReplacement(confirm: boolean) {
        confirming = confirm;
        status = null;
        error = "";
        await tick();
        document.getElementById(confirm ? "cancel-new-feed" : "replace-feed")?.focus();
    }

    async function replaceLink() {
        if (loading) return;
        loading = true;
        error = "";
        try {
            url = (await rotateCalendarFeed()).url;
            confirming = false;
            status = "rotated";
        } catch {
            error = m["mealPlan.calendar.error"]();
        } finally {
            loading = false;
        }
        await tick();
        link?.focus();
    }
</script>

<Dialog.Root onOpenChange={open => {
    if (!open) return;
    confirming = false;
    status = null;
    error = "";
    void loadLink();
}}>
    <Dialog.Trigger
        {disabled}
        class={buttonVariants({variant: "outline", class: "min-h-11 min-w-11 justify-self-end max-[23rem]:px-0 max-sm:text-[0.8125rem]"})}
        aria-label={m["mealPlan.calendar.button"]()}
        title={m["mealPlan.calendar.title"]()}
    >
        <CalendarPlus class="size-4" aria-hidden="true"/>
        <span class="hidden min-[23rem]:inline">{m["mealPlan.calendar.button"]()}</span>
    </Dialog.Trigger>
    <Dialog.Content>
        {#if confirming}
            <Dialog.Header>
                <Dialog.Title>{m["mealPlan.calendar.confirmTitle"]()}</Dialog.Title>
                <Dialog.Description>{m["mealPlan.calendar.confirmHint"]()}</Dialog.Description>
            </Dialog.Header>
            {#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
            <Dialog.Footer>
                <Button id="cancel-new-feed" variant="outline" disabled={loading} onclick={() => confirmReplacement(false)}>
                    {m["actions.cancel"]()}
                </Button>
                <Button variant="destructive" disabled={loading} onclick={replaceLink}>
                    {#if loading}<Spinner aria-label={m.loading()}/>{/if}
                    {m["mealPlan.calendar.rotate"]()}
                </Button>
            </Dialog.Footer>
        {:else}
            <Dialog.Header>
                <Dialog.Title>{m["mealPlan.calendar.title"]()}</Dialog.Title>
                <Dialog.Description>{m["mealPlan.calendar.description"]()}</Dialog.Description>
            </Dialog.Header>
            {#if loading}
                <div class="flex justify-center py-10"><Spinner aria-label={m.loading()}/></div>
            {:else if url}
                <div class="flex items-start gap-2 rounded-xl bg-primary/10 p-3 text-sm">
                    <LockKeyhole class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true"/>
                    <p>{m["mealPlan.calendar.security"]()}</p>
                </div>
                <div class="grid gap-2">
                    <div class="flex items-center gap-2">
                        <Input
                            aria-label={m["mealPlan.calendar.linkLabel"]()}
                            bind:ref={link}
                            readonly
                            value={url}
                            class="min-h-11 font-mono"
                            onclick={() => link?.select()}
                        />
                        <Button
                            aria-label={m["mealPlan.calendar.copy"]()}
                            title={m["mealPlan.calendar.copy"]()}
                            class="size-11"
                            size="icon"
                            disabled={loading}
                            onclick={copyLink}
                        >
                            {#if status === "copied"}<Check/>{:else}<Copy/>{/if}
                        </Button>
                    </div>
                    {#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
                    {#if status}
                        <p role="status" class="text-sm text-primary">
                            {status === "copied" ? m["mealPlan.calendar.copied"]() : m["mealPlan.calendar.rotated"]()}
                        </p>
                    {/if}
                </div>
                <div class="space-y-2 text-sm text-muted-foreground">
                    <p class="font-medium text-foreground">{m["mealPlan.calendar.howToTitle"]()}</p>
                    <ol class="list-decimal space-y-1 pl-5">
                        <li>{m["mealPlan.calendar.step1"]()}</li>
                        <li>{m["mealPlan.calendar.step2"]()}</li>
                        <li>{m["mealPlan.calendar.step3"]()}</li>
                    </ol>
                </div>
                <Dialog.Footer class="sm:justify-between">
                    <Button id="replace-feed" variant="ghost" class="text-muted-foreground" onclick={() => confirmReplacement(true)}>
                        <RefreshCw class="size-4" aria-hidden="true"/>
                        {m["mealPlan.calendar.rotate"]()}
                    </Button>
                    <Dialog.Close class={buttonVariants({variant: "outline"})}>{m["actions.close"]()}</Dialog.Close>
                </Dialog.Footer>
            {:else if error}
                <p role="alert" class="text-center text-sm text-destructive">{error}</p>
                <Button variant="outline" onclick={loadLink}>{m["actions.retry"]()}</Button>
            {/if}
        {/if}
    </Dialog.Content>
</Dialog.Root>
