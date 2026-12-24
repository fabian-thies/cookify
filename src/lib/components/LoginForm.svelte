<script lang="ts">
    import {onMount, tick, untrack} from "svelte";
    import {enhance} from "$app/forms";
    import {goto} from "$app/navigation";
    import {page} from "$app/state";
    import type {SubmitFunction} from "@sveltejs/kit";
    import {browserSupportsWebAuthn} from "@simplewebauthn/browser";
    import {CircleAlert, Fingerprint} from "lucide-svelte";
    import {Button} from "$lib/components/ui/button";
    import {Label} from "$lib/components/ui/label";
    import {Input} from "$lib/components/ui/input";
    import {Spinner} from "$lib/components/ui/spinner";
    import PasswordField from "./PasswordField.svelte";
    import {
        LEGACY_MIN_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH,
        sanitizeRedirectPath, validateUsername, validateEmail, validatePassword, validateLoginPassword
    } from "$lib/utils.js";
    import {m} from "$lib/paraglide/messages";
    import {loginWithPasskey} from "$lib/passkey";

    const {allowRegistrations, failed, retry}: {
        allowRegistrations?: boolean;
        failed: boolean;
        retry: () => void;
    } = $props();

    const id = $props.id();
    const redirectTo = $derived(page.url.searchParams.get("redirectTo"));
    let login = $state(true);
    let passkeySupported = $state(false);
    let passkeyBusy = $state(false);
    let submitting = $state(false);
    let title: HTMLHeadingElement;
    let form: HTMLFormElement;
    const busy = $derived(passkeyBusy || submitting);
    type Field = "username" | "email" | "password" | "confirmPassword";
    type Failure = {message: string; field?: Field};
    let failure = $state<Failure | undefined>(untrack(() => page.form ? serverError(page.status) : undefined));

    onMount(() => {
        passkeySupported = browserSupportsWebAuthn();
    });

    function serverError(status: number, field?: unknown): Failure {
        if (status === 429) return {message: m["login.tooMany"]()};
        if (status === 403) return {message: m["login.registrationClosed"]()};
        if (status === 400 && login) return {message: m["login.invalidCredentials"](), field: "password"};
        if (field === "email") return {message: m["form.emailInUse"](), field};
        if (field === "username") return {message: m["form.usernameInUse"](), field};
        return {message: m["actions.error"]()};
    }

    async function switchMode() {
        failure = undefined;
        login = !login;
        await tick();
        title.focus();
    }

    async function showError(error: Failure) {
        failure = error;
        await tick();
        if (error.field) form.querySelector<HTMLInputElement>('[name="' + error.field + '"]')?.focus();
        else document.getElementById(id + "-error")?.focus();
    }

    function validate(data: FormData): Failure | undefined {
        if (!validateUsername(data.get("username"))) return {field: "username", message: m["login.usernameHint"]()};
        if (login) {
            if (!validateLoginPassword(data.get("password"))) {
                return {field: "password", message: m["form.passwordLength"]({length: LEGACY_MIN_PASSWORD_LENGTH})};
            }
            return;
        }
        if (!validateEmail(data.get("email"))) return {field: "email", message: m["form.emailInvalid"]()};
        if (!validatePassword(data.get("password"))) {
            return {field: "password", message: m["form.passwordLength"]({length: MIN_PASSWORD_LENGTH})};
        }
        if (data.get("password") !== data.get("confirmPassword")) {
            return {field: "confirmPassword", message: m["form.passwordMismatch"]()};
        }
    }

    const submit: SubmitFunction = ({formData, cancel}) => {
        if (busy) return cancel();
        const error = validate(formData);
        if (error) {
            cancel();
            void showError(error);
            return;
        }
        failure = undefined;
        submitting = true;
        return async ({result, update}) => {
            try {
                if (result.type === "error" || result.type === "failure") {
                    await showError(serverError(result.status ?? 500, result.type === "failure" ? result.data?.field : undefined));
                } else {
                    await update({reset: false});
                }
            } finally {
                submitting = false;
            }
        };
    };

    async function handlePasskeyLogin() {
        if (busy) return;
        failure = undefined;
        passkeyBusy = true;
        try {
            await loginWithPasskey();
            await goto(sanitizeRedirectPath(redirectTo, page.url.origin));
        } catch {
            await showError({message: m["login.passkeyError"]()});
        } finally {
            passkeyBusy = false;
        }
    }
</script>

<svelte:head>
    <title>{login ? m["login.signIn"]() : m["login.createAccount"]()} · Cookify</title>
</svelte:head>

{#snippet errorMessage(field?: Field)}
    {#if failure && failure.field === field}
        <p id={id + "-error"} role="alert" tabindex="-1" class="flex items-start gap-2 text-sm leading-relaxed text-destructive outline-none">
            <CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
            {failure.message}
        </p>
    {/if}
{/snippet}

<section aria-labelledby={id + "-heading"} class="w-full max-w-[26rem] rounded-2xl border bg-card p-4 pb-2 shadow-xl shadow-black/10 min-[375px]:p-5 min-[375px]:pb-3 sm:p-7 sm:pb-5">
    <header class="mb-5 text-center sm:mb-6">
        <h1 id={id + "-heading"} bind:this={title} tabindex="-1" class="text-xl font-semibold tracking-tight outline-none sm:text-2xl">
            {login ? m["login.welcomeBack"]() : m["login.createAccount"]()}
        </h1>
        <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
            {login ? m["login.signInToContinue"]() : m["login.enterDetailsToStart"]()}
        </p>
    </header>
    <form
        bind:this={form}
        action={login ? "?/login" : "?/register"}
        method="post" novalidate
        use:enhance={submit}
        class="grid min-w-0 grid-cols-1 gap-4"
        oninput={() => failure = undefined}
    >
        {#if redirectTo}<input type="hidden" name="redirectTo" value={redirectTo}/>{/if}
        <div class="grid gap-2">
            <Label for="username-{id}">{m["login.username"]()}</Label>
            <Input id="username-{id}" name="username" minlength={3} maxlength={31} required class="h-11"
                   autocomplete="username" autocapitalize="none" spellcheck={false} readonly={busy}
                   placeholder={m["login.enterUsername"]()} aria-invalid={failure?.field === "username"}
                   aria-describedby={failure?.field === "username" ? id + "-error" : login ? undefined : id + "-username-hint"}/>
            {#if !login && failure?.field !== "username"}
                <p id={id + "-username-hint"} class="text-xs leading-relaxed text-muted-foreground">{m["login.usernameHint"]()}</p>
            {/if}
            {@render errorMessage("username")}
        </div>

        {#if !login}
            <div class="grid gap-2">
                <Label for="email-{id}">{m["login.email"]()}</Label>
                <Input autocomplete="email" id="email-{id}" name="email" type="email" required readonly={busy}
                       class="h-11" spellcheck={false} placeholder={m["login.emailPlaceholder"]()}
                       aria-invalid={failure?.field === "email"}
                       aria-describedby={failure?.field === "email" ? id + "-error" : undefined}/>
                {@render errorMessage("email")}
            </div>
        {/if}

        {#key login}
            <div class="grid gap-2">
                <Label for="password-{id}">{m["login.password"]()}</Label>
                <PasswordField
                    id="password-{id}" name="password" autocomplete={login ? "current-password" : "new-password"}
                    minlength={login ? LEGACY_MIN_PASSWORD_LENGTH : MIN_PASSWORD_LENGTH} required readonly={busy}
                    aria-invalid={failure?.field === "password"}
                    aria-describedby={failure?.field === "password" ? id + "-error" : login ? undefined : id + "-password-hint"}
                />
                {#if !login && failure?.field !== "password"}
                    <p class="text-xs leading-relaxed text-muted-foreground" id={id + "-password-hint"}>
                        {m["form.passwordLength"]({length: MIN_PASSWORD_LENGTH})}
                    </p>
                {/if}
                {@render errorMessage("password")}
            </div>
        {/key}
        {#if !login}
            <div class="grid gap-2">
                <Label for="confirm-password-{id}">{m["login.confirmPassword"]()}</Label>
                <PasswordField
                    id="confirm-password-{id}" name="confirmPassword" required readonly={busy}
                    autocomplete="new-password" minlength={MIN_PASSWORD_LENGTH}
                    aria-invalid={failure?.field === "confirmPassword"}
                    aria-describedby={failure?.field === "confirmPassword" ? id + "-error" : undefined}
                />
                {@render errorMessage("confirmPassword")}
            </div>
        {/if}
        {@render errorMessage()}
        <Button class="w-full" disabled={busy} aria-busy={submitting} size="lg" type="submit">
            {#if submitting}<Spinner aria-hidden="true"/>{/if}
            {login ? m["login.signIn"]() : m["login.createAccountButton"]()}
        </Button>
        {#if login && passkeySupported}
            <div class="flex items-center gap-3 text-xs text-muted-foreground">
                <span class="h-px flex-1 bg-border"></span>{m["login.or"]()}<span class="h-px flex-1 bg-border"></span>
            </div>
            <Button class="w-full border-control" disabled={busy} aria-busy={passkeyBusy}
                    onclick={handlePasskeyLogin} size="lg" variant="outline">
                {#if passkeyBusy}<Spinner aria-hidden="true"/>{:else}<Fingerprint class="size-5" aria-hidden="true"/>{/if}
                {m["login.passkey"]()}
            </Button>
        {/if}
    </form>

    <div class="mt-2 flex min-h-11 flex-wrap items-center justify-center gap-x-1 text-center text-sm text-muted-foreground">
        {#if failed}
            <p role="alert" class="mt-2">{m["login.registrationFailed"]()}</p>
            <Button variant="link" onclick={retry}>{m["actions.retry"]()}</Button>
        {:else if allowRegistrations}
            {login ? m["login.noAccount"]() : m["login.haveAccount"]()}
            <Button class="min-h-11 px-1" variant="link" disabled={busy} onclick={switchMode}>
                {login ? m["login.signUp"]() : m["login.signInLink"]()}
            </Button>
        {:else if allowRegistrations === false}
            <p class="py-2">{m["login.registrationClosed"]()}</p>
        {/if}
    </div>
</section>
