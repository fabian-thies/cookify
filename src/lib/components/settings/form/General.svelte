<script lang="ts">
    import {onMount, tick, untrack} from "svelte";
    import {enhance} from "$app/forms";
    import {beforeNavigate, invalidateAll} from "$app/navigation";
    import type {SubmitFunction} from "@sveltejs/kit";
    import {toast} from "svelte-sonner";
    import {Camera, Check, ChevronDown, LockKeyhole, UserRound, X} from "lucide-svelte";
    import {m} from "$lib/paraglide/messages";
    import {setLocale} from "$lib/paraglide/runtime.js";
    import {Button} from "$lib/components/ui/button";
    import {Label} from "$lib/components/ui/label";
    import {Input} from "$lib/components/ui/input";
    import {Spinner} from "$lib/components/ui/spinner";
    import * as Avatar from "$lib/components/ui/avatar";
    import SelectComponent from "$lib/components/ui/select/SelectComponent.svelte";
    import PasswordField from "$lib/components/PasswordField.svelte";
    import type {PublicUser} from "$lib/server/db/schema";
    import {imageVariantUrl} from "$lib/images";
    import {MIN_PASSWORD_LENGTH, validateUsername, validateEmail, validatePassword} from "$lib/utils";

    const {user, deleted}: {user: PublicUser; deleted: boolean} = $props();

    const languageOptions = [
        {value: "de", label: "Deutsch"},
        {value: "en", label: "English"},
        {value: "es", label: "Español"}
    ];

    let username = $state(untrack(() => user.username));
    let email = $state(untrack(() => user.email));
    let language = $state<string>(untrack(() => user.language || "en"));
    let fileInput: HTMLInputElement;
    let selectedFile = $state<File>();
    let preview = $state<string>();
    let passwordOpen = $state(false);
    let currentPassword = $state("");
    let password = $state("");
    let confirm = $state("");
    let ready = $state(false);
    let busy = $state(false);
    let failure = $state<{target: string; message: string}>();

    onMount(() => { ready = true; });

    const changingEmail = $derived(email !== user.email);
    const changingPassword = $derived(!!password || !!confirm);
    const dirty = $derived(changingEmail || changingPassword || !!selectedFile
        || username !== user.username || language !== (user.language || "en"));
    const mismatch = $derived(!!confirm && password !== confirm);

    $effect(() => {
        if (!selectedFile) return;
        const url = URL.createObjectURL(selectedFile);
        preview = url;
        return () => URL.revokeObjectURL(url);
    });

    function selectPhoto() {
        const file = fileInput.files?.[0];
        failure = undefined;
        if (!file) return;
        if (file.size === 0 || file.size > 15 * 1024 * 1024) {
            clearPhoto();
            void showError("avatar-button", m["settings.profile.avatarInvalid"]());
            return;
        }
        selectedFile = file;
    }

    function clearPhoto() {
        selectedFile = undefined;
        preview = undefined;
        fileInput.value = "";
        failure = undefined;
    }

    function reset() {
        username = user.username;
        email = user.email;
        language = user.language || "en";
        currentPassword = password = confirm = "";
        passwordOpen = false;
        clearPhoto();
    }

    async function discard() {
        // The discard button disappears. Return keyboard focus to the first
        // edited field without opening a software keyboard on a touch device.
        const target = selectedFile ? "avatar-button" : username !== user.username ? "username"
            : language !== (user.language || "en") ? "language" : changingEmail ? "email" : "password-toggle";
        const keyboard = document.activeElement?.matches(":focus-visible");
        reset();
        await tick();
        if (keyboard) document.getElementById(target)?.focus();
    }

    function togglePassword() {
        passwordOpen = !passwordOpen;
        if (!passwordOpen) {
            password = confirm = "";
            if (!changingEmail) currentPassword = "";
            failure = undefined;
        }
    }

    async function showError(target: string, message: string) {
        failure = {target, message};
        await tick();
        document.getElementById(target)?.focus();
    }

    const save: SubmitFunction = ({cancel}) => {
        if (busy || !dirty) return cancel();
        if (!validateUsername(username)) {
            cancel();
            return void showError("username", m["login.usernameHint"]());
        }
        if (!validateEmail(email)) {
            cancel();
            return void showError("email", m["form.emailInvalid"]());
        }
        if ((changingEmail || changingPassword) && !currentPassword) {
            cancel();
            return void showError("currentPassword", m["settings.profile.currentPasswordRequired"]());
        }
        if (changingPassword && !validatePassword(password)) {
            cancel();
            return void showError("password", m["form.passwordLength"]({length: MIN_PASSWORD_LENGTH}));
        }
        if (password !== confirm) {
            cancel();
            return void showError("passwordConfirm", m["form.passwordMismatch"]());
        }
        const previousLanguage = user.language;
        busy = true;
        failure = undefined;
        return async ({result, update}) => {
            try {
                if (result.type === "redirect") return await update();
                if (result.type === "success") {
                    await invalidateAll();
                    reset();
                    if (user.language && user.language !== previousLanguage) {
                        // invalidateAll may already have updated the locale cookie. Refresh
                        // the layout and document language even if Paraglide sees no change.
                        await setLocale(user.language, {reload: false});
                        window.location.reload();
                        return;
                    }
                    toast.success(m["settings.profile.saved"]());
                    return;
                }
                const data = result.type === "failure" ? result.data : undefined;
                if (data?.currentPasswordInvalid) return showError("currentPassword", m["settings.profile.currentPasswordInvalid"]());
                if (data?.currentPasswordRequired) return showError("currentPassword", m["settings.profile.currentPasswordRequired"]());
                if (data?.usernameInUse) return showError("username", m["form.usernameInUse"]());
                if (data?.emailInUse) return showError("email", m["form.emailInUse"]());
                if (data?.avatarInvalid) return showError("avatar-button", m["settings.profile.avatarInvalid"]());
                if (data?.avatarUploadFailed) return showError("avatar-button", m["settings.profile.avatarUploadFailed"]());
                return showError("save-profile", m["settings.profile.error"]());
            } finally {
                busy = false;
            }
        };
    };

    beforeNavigate(({cancel, willUnload}) => {
        if (!willUnload && dirty && !deleted && !window.confirm(m["settings.profile.unsaved"]())) cancel();
    });

    function beforeUnload(event: BeforeUnloadEvent) {
        if (!dirty || deleted) return;
        event.preventDefault();
        event.returnValue = "";
    }
</script>

<svelte:window onbeforeunload={beforeUnload}/>

{#snippet fieldError(target: string)}
    {#if failure?.target === target}
        <p role="alert" id={target + "-error"} class="text-sm leading-relaxed text-destructive">{failure.message}</p>
    {/if}
{/snippet}

<form
    id="settings-form" aria-busy={!ready || busy} novalidate action="?/save" method="POST" enctype="multipart/form-data"
    class="grid min-w-0 grid-cols-1 gap-5 rounded-2xl border bg-card p-4 sm:gap-6 sm:p-6"
    use:enhance={save} oninput={() => failure = undefined}
>
    <h2 class="section-title flex items-center gap-2.5">
        <UserRound class="size-5 shrink-0 text-primary" aria-hidden="true"/>{m["settings.profile.title"]()}
    </h2>

    <div class="space-y-2">
        <div class="flex items-center gap-3 sm:gap-5">
            <Avatar.Root class="size-14 shrink-0 ring-1 ring-border sm:size-20" aria-hidden="true">
                {#if preview || user.avatar}
                    <Avatar.Image alt="" src={preview ?? imageVariantUrl(user.avatar, "thumb")}/>
                {/if}
                <Avatar.Fallback class="text-lg font-medium text-primary">{username.slice(0, 2).toUpperCase()}</Avatar.Fallback>
            </Avatar.Root>
            <input id="avatar" type="file" accept="image/*,.heic,.heif" name="avatar" aria-label={m["settings.profile.changeAvatar"]()}
                   bind:this={fileInput} hidden onchange={selectPhoto}/>
            <div class="min-w-0 space-y-1.5">
                <Button id="avatar-button" aria-controls="avatar" aria-describedby={failure?.target === "avatar-button" ? "avatar-button-error" : "avatar-hint"}
                        disabled={!ready || busy} variant="outline" onclick={() => fileInput.click()}>
                    <Camera aria-hidden="true"/>{m["settings.profile.changeAvatar"]()}
                </Button>
                <p id="avatar-hint" class="text-xs leading-relaxed text-muted-foreground">{m["settings.profile.avatarHint"]()}</p>
            </div>
        </div>
        {#if selectedFile}
            <div class="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 text-sm">
                <span class="min-w-0 truncate" title={selectedFile.name}>{selectedFile.name}</span>
                <Button variant="ghost" size="icon" class="size-11" disabled={!ready || busy} onclick={clearPhoto} aria-label={m["settings.profile.removeSelection"]()}>
                    <X aria-hidden="true"/>
                </Button>
            </div>
        {/if}
        {@render fieldError("avatar-button")}
    </div>

    <div class="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-5">
        <div class="space-y-2">
            <Label for="username">{m["settings.profile.username"]()}</Label>
            <Input autocapitalize="none" autocomplete="username" id="username" maxlength={31} minlength={3}
                   name="username" bind:value={username} required readonly={!ready || busy} spellcheck={false} class="h-11"
                   aria-invalid={failure?.target === "username"} aria-describedby={failure?.target === "username" ? "username-error" : undefined}/>
            {@render fieldError("username")}
        </div>
        <div class="space-y-2">
            <Label for="language">{m["settings.profile.language"]()}</Label>
            <SelectComponent bind:value={language} name="language" options={languageOptions}
                             class="w-full data-[size=default]:min-h-11" disabled={!ready || busy} required/>
        </div>
        <div class="space-y-2 sm:col-span-2">
            <Label for="email">{m["settings.profile.email"]()}</Label>
            <Input id="email" name="email" autocomplete="email" bind:value={email} required readonly={!ready || busy} type="email"
                   spellcheck={false} class="h-11" aria-invalid={failure?.target === "email"}
                   aria-describedby={failure?.target === "email" ? "email-error" : undefined}/>
            {@render fieldError("email")}
        </div>
    </div>

    <div class="grid min-w-0 grid-cols-1 gap-4 border-t pt-4">
        <button type="button" class="flex min-h-11 items-center gap-2.5 rounded-lg text-left text-sm font-medium hover:text-primary"
                id="password-toggle" aria-expanded={passwordOpen} aria-controls="new-password-fields" onclick={togglePassword} disabled={!ready || busy}>
            <LockKeyhole class="size-[1.125rem] shrink-0 text-primary" aria-hidden="true"/>
            {m["settings.profile.changePassword"]()}
            <ChevronDown class="ml-auto size-5 shrink-0 transition-transform {passwordOpen ? 'rotate-180' : ''}" aria-hidden="true"/>
        </button>
        {#if passwordOpen || changingEmail}
            <div class="space-y-2">
                <Label for="currentPassword">{m["settings.profile.currentPassword"]()}</Label>
                <PasswordField id="currentPassword" name="currentPassword" bind:value={currentPassword}
                               aria-invalid={failure?.target === "currentPassword"}
                               aria-describedby={failure?.target === "currentPassword" ? "currentPassword-error" : "current-hint"}
                               autocomplete="current-password" readonly={!ready || busy} required={changingEmail || changingPassword}/>
                {@render fieldError("currentPassword")}
                <p class="text-xs leading-relaxed text-muted-foreground" id="current-hint">{m["settings.profile.currentPasswordHint"]()}</p>
            </div>
        {/if}
        <div id="new-password-fields" hidden={!passwordOpen}>
            {#if passwordOpen}
                <div class="grid min-w-0 grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-5">
                    <div class="space-y-2">
                        <Label for="password">{m["settings.profile.newPassword"]()}</Label>
                        <PasswordField id="password" name="password" bind:value={password} autocomplete="new-password"
                                       required={!!confirm} readonly={!ready || busy} minlength={MIN_PASSWORD_LENGTH}
                                       aria-invalid={failure?.target === "password"}
                                       aria-describedby={failure?.target === "password" ? "password-error" : "password-length"}/>
                        {@render fieldError("password")}
                        {#if failure?.target !== "password"}
                        <p class="flex items-center gap-1 text-xs leading-relaxed text-muted-foreground" id="password-length">
                            {#if password.length >= MIN_PASSWORD_LENGTH}
                                <Check class="size-4 text-primary" aria-hidden="true"/>{m["settings.profile.passwordOk"]()}
                            {:else}
                                {m["form.passwordLength"]({length: MIN_PASSWORD_LENGTH})}
                            {/if}
                        </p>
                        {/if}
                    </div>
                    <div class="space-y-2">
                        <Label for="passwordConfirm">{m["settings.profile.confirmPassword"]()}</Label>
                        <PasswordField id="passwordConfirm" name="passwordConfirm" bind:value={confirm} autocomplete="new-password"
                                       required={!!password} readonly={!ready || busy} minlength={MIN_PASSWORD_LENGTH}
                                       aria-invalid={mismatch || failure?.target === "passwordConfirm"}
                                       aria-describedby={failure?.target === "passwordConfirm" ? "passwordConfirm-error" : confirm ? "confirm-match" : undefined}/>
                        {@render fieldError("passwordConfirm")}
                        {#if confirm && failure?.target !== "passwordConfirm"}
                            <p id="confirm-match" class="text-xs leading-relaxed {mismatch ? 'text-destructive' : 'text-muted-foreground'}">
                                {mismatch ? m["form.passwordMismatch"]() : m["settings.profile.match"]()}
                            </p>
                        {/if}
                    </div>
                </div>
            {/if}
        </div>
    </div>

    {@render fieldError("save-profile")}
    <div class="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
        {#if dirty}
            <Button variant="ghost" disabled={!ready || busy} onclick={discard}>{m["settings.profile.reset"]()}</Button>
        {/if}
        <Button type="submit" id="save-profile" class="min-h-11" disabled={!ready || busy || !dirty} aria-busy={busy}>
            {#if busy}<Spinner aria-hidden="true"/>{/if}
            {m["settings.profile.save"]()}
        </Button>
    </div>
</form>
