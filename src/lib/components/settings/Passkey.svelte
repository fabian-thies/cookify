<script lang="ts">
    import {onMount, tick} from "svelte";
    import {enhance} from "$app/forms";
    import {invalidateAll} from "$app/navigation";
    import {browserSupportsWebAuthn} from "@simplewebauthn/browser";
    import {Fingerprint, Plus, Trash2} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import {addPasskey} from "$lib/passkey";
    import {revealNotice} from "$lib/reveal-notice";
    import {Button} from "$lib/components/ui/button";
    import {Spinner} from "$lib/components/ui/spinner";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";

    const {passkeys}: {passkeys: {id: string; createdAt: Date}[]} = $props();
    const dateFormat = new Intl.DateTimeFormat(getLocale(), {dateStyle: "medium", timeStyle: "short"});
    let addButton = $state<HTMLButtonElement | null>(null);
    let supported = $state<boolean>();
    let adding = $state(false);
    let removing = $state("");
    let message = $state("");
    const busy = $derived(adding || !!removing);

    onMount(() => { supported = browserSupportsWebAuthn(); });

    async function add() {
        if (busy) return;
        adding = true;
        message = "";
        try {
            await addPasskey();
            await invalidateAll();
            toast.success(m["settings.passkey.added"]());
        } catch {
            message = m["settings.passkey.error"]();
        } finally {
            adding = false;
        }
    }
</script>

<section class="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-4 sm:p-6">
    <h2 class="section-title flex items-center gap-2.5">
        <Fingerprint class="size-5 shrink-0 text-primary" aria-hidden="true"/>{m["settings.passkey.title"]()}
    </h2>
    <p class="text-sm leading-relaxed text-muted-foreground">{m["settings.passkey.description"]()}</p>
    <ul class="flex min-w-0 flex-col gap-2">
        {#each passkeys as key (key.id)}
            {@const date = dateFormat.format(new Date(key.createdAt))}
            <li class="flex min-w-0 items-center justify-between gap-2 rounded-xl border p-1.5 pl-3">
                <span class="text-sm">{date}</span>
                <form action="?/deletePasskey" method="POST" use:enhance={({cancel}) => {
                    if (busy) return cancel();
                    removing = key.id;
                    message = "";
                    return async ({result}) => {
                        try {
                            if (result.type !== "success") {
                                message = m["settings.passkey.removeError"]();
                                return;
                            }
                            await invalidateAll();
                            toast.success(m["settings.passkey.deleted"]());
                        } finally {
                            removing = "";
                            await tick();
                            addButton?.focus({preventScroll: true});
                        }
                    };
                }}>
                    <input name="id" type="hidden" value={key.id}/>
                    <Button size="icon" class="size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            type="submit" variant="ghost" disabled={busy}
                            aria-label={m["settings.passkey.delete"]() + " · " + date} title={m["settings.passkey.delete"]()}>
                        {#if removing === key.id}<Spinner aria-hidden="true"/>{:else}<Trash2 aria-hidden="true"/>{/if}
                    </Button>
                </form>
            </li>
        {:else}
            <li class="text-sm text-muted-foreground">{m["settings.passkey.empty"]()}</li>
        {/each}
    </ul>
    {#if message}<p role="alert" {@attach revealNotice} class="text-sm text-destructive">{message}</p>{/if}
    {#if supported === false}
        <p class="text-sm text-muted-foreground">{m["settings.passkey.unavailable"]()}</p>
    {:else}
        <Button bind:ref={addButton} disabled={!supported || !!removing} aria-disabled={!supported || busy} aria-busy={adding}
                onclick={add} variant="outline" class="min-h-11 w-full">
            {#if adding}<Spinner aria-hidden="true"/>{:else}<Plus aria-hidden="true"/>{/if}
            {m["settings.passkey.add"]()}
        </Button>
    {/if}
</section>
