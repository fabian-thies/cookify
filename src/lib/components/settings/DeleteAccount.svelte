<script lang="ts">
    import {tick} from "svelte";
    import {enhance} from "$app/forms";
    import {goto} from "$app/navigation";
    import {Trash2} from "lucide-svelte";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Input} from "$lib/components/ui/input";
    import {Label} from "$lib/components/ui/label";
    import {Spinner} from "$lib/components/ui/spinner";
    import PasswordField from "$lib/components/PasswordField.svelte";
    import {prepareOfflineCleanup} from "$lib/offline-recipes";
    import {m} from "$lib/paraglide/messages";

    const {username, onDeleted}: {username: string; onDeleted: () => void} = $props();
    let open = $state(false);
    let confirmation = $state("");
    let password = $state("");
    let busy = $state(false);
    let message = $state("");
    let passwordField = $state<HTMLInputElement | null>(null);
    const valid = $derived(confirmation === username && !!password);

    function changeOpen(next: boolean) {
        if (busy) return;
        open = next;
        confirmation = password = message = "";
    }
</script>

<section class="flex min-w-0 flex-col items-start gap-4 rounded-2xl border border-destructive/30 bg-card p-4 sm:p-6 md:flex-row md:items-center md:justify-between md:gap-8">
    <div class="space-y-2">
        <h2 class="flex items-center gap-2 text-base font-semibold">
            <Trash2 class="size-[1.125rem] shrink-0 text-destructive" aria-hidden="true"/>
            {m["settings.profile.delete.title"]()}
        </h2>
        <p class="max-w-2xl text-sm leading-relaxed text-muted-foreground">{m["settings.profile.delete.description"]()}</p>
    </div>

    <Dialog.Root {open} onOpenChange={changeOpen}>
        <Dialog.Trigger class={buttonVariants({variant: "outline", class: "shrink-0 border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive"})}>
            {m["settings.profile.delete.cta"]()}
        </Dialog.Trigger>
        <Dialog.Content class="sm:max-w-md" showCloseButton={!busy}>
            <Dialog.Header>
                <Dialog.Title>{m["settings.profile.delete.confirmTitle"]()}</Dialog.Title>
                <Dialog.Description>{m["settings.profile.delete.description"]()}</Dialog.Description>
            </Dialog.Header>
            <form
                action="?/delete" class="grid min-w-0 grid-cols-1 gap-4" method="POST"
                oninput={() => message = ""}
                use:enhance={({cancel}) => {
                    if (busy || !valid) return cancel();
                    const cleanup = prepareOfflineCleanup();
                    busy = true;
                    return async ({result}) => {
                        if (result.type === "redirect") {
                            cleanup();
                            onDeleted();
                            await goto(result.location, {replaceState: true, invalidateAll: true});
                            return;
                        }
                        busy = false;
                        message = result.type === "failure" && result.data?.currentPasswordInvalid
                            ? m["settings.profile.currentPasswordInvalid"]() : m["actions.error"]();
                        await tick();
                        passwordField?.focus();
                    };
                }}
            >
                <div class="space-y-2">
                    <Label for="delete-confirm">{m["settings.profile.delete.typeToConfirm"]({username})}</Label>
                    <Input autocomplete="off" autocapitalize="none" spellcheck={false} bind:value={confirmation}
                           readonly={busy} id="delete-confirm" required/>
                </div>
                <div class="space-y-2">
                    <Label for="delete-password">{m["settings.profile.currentPassword"]()}</Label>
                    <PasswordField id="delete-password" name="currentPassword" autocomplete="current-password"
                                   readonly={busy} required bind:ref={passwordField} bind:value={password}
                                   aria-invalid={!!message} aria-describedby={message ? "delete-error" : undefined}/>
                    {#if message}<p id="delete-error" role="alert" class="text-sm text-destructive">{message}</p>{/if}
                </div>
                <Dialog.Footer>
                    <Dialog.Close disabled={busy} class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                    <Button disabled={!valid || busy} aria-busy={busy} type="submit" variant="destructive">
                        {#if busy}<Spinner aria-hidden="true"/>{/if}
                        {m["settings.profile.delete.cta"]()}
                    </Button>
                </Dialog.Footer>
            </form>
        </Dialog.Content>
    </Dialog.Root>
</section>
