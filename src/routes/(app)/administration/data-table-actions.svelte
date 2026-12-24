<script lang="ts">
    import {tick} from "svelte";
    import {Ellipsis, KeyRound, Mail, Trash2} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import {Button, buttonVariants} from "$lib/components/ui/button";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
    import * as Dialog from "$lib/components/ui/dialog";
    import {Label} from "$lib/components/ui/label";
    import {Input} from "$lib/components/ui/input";
    import PasswordField from "$lib/components/PasswordField.svelte";
    import {Spinner} from "$lib/components/ui/spinner";
    import {setUserEmail, setUserPassword, removeUser} from "$lib/functions/user.remote";
    import type {PublicUser} from "$lib/server/db/schema";
    import {MIN_PASSWORD_LENGTH, validateEmail, validatePassword} from "$lib/utils";
    import {m} from "$lib/paraglide/messages";

    const {user, onChanged, emailTaken}: {
        user: PublicUser;
        onChanged: (id: string, email?: string) => void;
        emailTaken: (email: string) => boolean;
    } = $props();

    const id = $props.id();
    let trigger = $state<HTMLButtonElement | null>(null);
    let input = $state<HTMLInputElement | null>(null);
    let mode = $state<"email" | "password" | "delete">("email");
    let open = $state(false);
    let value = $state("");
    let busy = $state(false);
    let failure = $state("");
    const name = $derived(m["admin.users.open"]({username: user.username}));
    const title = $derived(mode === "email" ? m["admin.users.actions.editEmail"]()
        : mode === "password" ? m["admin.users.actions.editPassword"]() : m["admin.users.actions.deleteUser"]());

    function show(action: typeof mode) {
        mode = action;
        value = mode === "email" ? user.email : "";
        failure = "";
        toast.dismiss("admin-user");
        open = true;
    }

    async function save(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;

        if (mode === "email") {
            if (value.trim() === user.email) return;
            if (!validateEmail(value.trim()) || emailTaken(value.trim())) {
                failure = validateEmail(value.trim()) ? m["form.emailInUse"]() : m["form.emailInvalid"]();
                input?.focus();
                return;
            }
        }
        if (mode === "password" && !validatePassword(value)) {
            failure = m["form.passwordLength"]({length: MIN_PASSWORD_LENGTH});
            input?.focus();
            return;
        }
        busy = true;
        failure = "";
        try {
            const userId = user.id;
            if (mode === "email") {
                const result = await setUserEmail({userId, email: value.trim()});
                onChanged(userId, result.email);
                toast.success(m["admin.users.actions.emailUpdated"](), {id: "admin-user"});
            } else if (mode === "password") {
                await setUserPassword({userId, password: value});
                toast.success(m["admin.users.actions.passwordUpdated"](), {id: "admin-user"});
            } else {
                await removeUser({userId});
                onChanged(userId);
                toast.success(m["admin.users.actions.userDeleted"](), {id: "admin-user"});
            }
            open = false;
            value = "";
        } catch {
            failure = mode === "email" ? m["admin.users.actions.errorEmail"]()
                : mode === "password" ? m["admin.users.actions.errorPassword"]() : m["admin.users.actions.errorDelete"]();
        } finally {
            busy = false;
            if (failure) {
                await tick();
                input?.focus();
            }
        }
    }
</script>

<DropdownMenu.Root>
    <DropdownMenu.Trigger
        id={"actions-" + user.id} bind:ref={trigger} aria-label={name} title={name}
        class={buttonVariants({variant: "ghost", size: "icon", class: "size-11"})}
    >
        <Ellipsis aria-hidden="true"/>
    </DropdownMenu.Trigger>
    <DropdownMenu.Content align="end" class="w-60" aria-label={name} onCloseAutoFocus={event => {
        if (open) event.preventDefault();
    }}>
        <DropdownMenu.Label class="wrap-anywhere">{user.username}</DropdownMenu.Label>
        <DropdownMenu.Item onSelect={() => show("email")}>
            <Mail aria-hidden="true"/>{m["admin.users.actions.editEmail"]()}
        </DropdownMenu.Item>
        <DropdownMenu.Item onSelect={() => show("password")}>
            <KeyRound aria-hidden="true"/>{m["admin.users.actions.editPassword"]()}
        </DropdownMenu.Item>
        <DropdownMenu.Separator/>
        <DropdownMenu.Item variant="destructive" onSelect={() => show("delete")}>
            <Trash2 aria-hidden="true"/>{m["admin.users.actions.deleteUser"]()}
        </DropdownMenu.Item>
    </DropdownMenu.Content>
</DropdownMenu.Root>

<Dialog.Root {open} onOpenChange={next => {
    if (busy) return;
    open = next;
    if (!next) value = "";
}}>
    <Dialog.Content class="sm:max-w-md" showCloseButton={!busy}
                    onCloseAutoFocus={event => {
                        event.preventDefault();
                        trigger?.focus({preventScroll: true});
                    }}>
        <Dialog.Header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Description>
                {#if mode === "email"}
                    {m["admin.users.actions.emailDescription"]({username: user.username})}
                {:else if mode === "password"}
                    {m["admin.users.actions.passwordDescription"]({username: user.username})}
                    {m["admin.users.endSessions"]()}
                {:else}
                    {m["admin.users.actions.deleteDescription"]({username: user.username})}
                {/if}
            </Dialog.Description>
        </Dialog.Header>
        <form novalidate class="grid min-w-0 grid-cols-1 gap-4" onsubmit={save} oninput={() => failure = ""}>
            {#if mode === "email"}
                <div class="space-y-2">
                    <Label for={id}>{m["login.email"]()}</Label>
                    <Input {id} type="email" bind:value bind:ref={input} autocomplete="off" readonly={busy} required
                           aria-invalid={!!failure} aria-describedby={failure ? id + "-error" : undefined}/>
                </div>
            {:else if mode === "password"}
                <div class="space-y-2">
                    <Label for={id}>{m["settings.profile.newPassword"]()}</Label>
                    <PasswordField {id} bind:value bind:ref={input} autocomplete="new-password" required
                                   minlength={MIN_PASSWORD_LENGTH} readonly={busy} aria-invalid={!!failure}
                                   aria-describedby={failure ? id + "-error" : id + "-hint"}/>
                    {#if !failure}<p class="text-sm text-muted-foreground" id={id + "-hint"}>{m["form.passwordLength"]({length: MIN_PASSWORD_LENGTH})}</p>{/if}
                </div>
            {/if}
            {#if failure}<p id={id + "-error"} role="alert" class="text-sm text-destructive">{failure}</p>{/if}
            <Dialog.Footer>
                <Dialog.Close disabled={busy} class={buttonVariants({variant: "outline"})}>{m["actions.cancel"]()}</Dialog.Close>
                <Button type="submit" variant={mode === "delete" ? "destructive" : "default"} aria-busy={busy}
                        disabled={busy || (mode === "email" && (!value.trim() || value.trim() === user.email))}>
                    {#if busy}<Spinner aria-hidden="true"/>{/if}
                    {mode === "email" ? m["admin.users.actions.saveEmail"]()
                        : mode === "password" ? m["admin.users.actions.savePassword"]() : m["admin.users.actions.deleteUser"]()}
                </Button>
            </Dialog.Footer>
        </form>
    </Dialog.Content>
</Dialog.Root>
