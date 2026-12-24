<script lang="ts">
    import {ShieldCheck, Sparkles} from "lucide-svelte";
    import {Button} from "$lib/components/ui/button";
    import {Checkbox} from "$lib/components/ui/checkbox";
    import {Label} from "$lib/components/ui/label";
    import {revealNotice} from "$lib/reveal-notice";
    import {Spinner} from "$lib/components/ui/spinner";
    import {m} from "$lib/paraglide/messages";

    let {type, enabled = $bindable(), configured = true, changed, busy, failed, onSave}: {
        type: "account" | "ai";
        enabled: boolean;
        configured?: boolean;
        changed: boolean;
        busy: boolean;
        failed: boolean;
        onSave: () => void;
    } = $props();
    const ai = $derived(type === "ai");
    const id = $derived(ai ? "ai_enabled" : "allow_registrations");
</script>

<form class="grid min-w-0 grid-cols-1 items-start gap-5 rounded-2xl border bg-card p-4 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12"
      onsubmit={event => {event.preventDefault(); onSave();}}>
    <div class="space-y-3">
        <h2 class="section-title flex items-center gap-2.5">
            {#if ai}<Sparkles class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {:else}<ShieldCheck class="size-5 shrink-0 text-primary" aria-hidden="true"/>{/if}
            {ai ? m["admin.ai.title"]() : m["admin.security.title"]()}
        </h2>
        <p id={id + "-help"} class="max-w-prose text-sm leading-relaxed text-muted-foreground">
            {ai ? m["admin.ai.description"]() : m["admin.security.help"]()}
        </p>
        {#if ai}
            <p class="text-sm {configured ? 'text-foreground' : 'text-primary'}">
                {configured ? m["admin.ai.configured"]() : m["admin.ai.notConfigured"]()}
            </p>
            <p class="text-xs leading-relaxed text-muted-foreground">{m["admin.ai.envHint"]()}</p>
        {/if}
    </div>
    <div class="flex min-w-0 flex-col gap-4 sm:items-start">
        <Label for={id} class="min-h-12 w-full gap-3 rounded-xl border bg-background/50 px-3 py-3 hover:bg-accent/50 sm:px-4">
            <Checkbox {id} bind:checked={enabled} disabled={busy || !configured} aria-describedby={id + "-help"} class="size-5"/>
            {ai ? m["admin.ai.enable"]() : m["admin.security.allowRegistrations"]()}
        </Label>
        {#if failed && changed}
            <p role="alert" {@attach revealNotice} class="text-sm text-destructive">{m["actions.error"]()}</p>
        {/if}
        {#if configured}
            <Button type="submit" class="min-h-11" disabled={busy || !changed} aria-busy={busy}>
                {#if busy}<Spinner aria-hidden="true"/>{m["admin.saving"]()}{:else}{m["admin.save"]()}{/if}
            </Button>
        {/if}
    </div>
</form>
