<script lang="ts">
    import {onMount} from "svelte";
    import {CircleCheck, ChefHat} from "lucide-svelte";
    import LoginForm from "$lib/components/LoginForm.svelte";
    import {getAllowRegistrations} from "$lib/functions/site.remote";
    import {m} from "$lib/paraglide/messages";

    let restored = $state(false);
    let allowRegistrations = $state<boolean>();
    let failed = $state(false);

    async function loadSettings() {
        failed = false;
        try {
            allowRegistrations = await getAllowRegistrations().run();
        } catch {
            failed = true;
        }
    }

    onMount(() => {
        queueMicrotask(loadSettings);
        try {
            restored = sessionStorage.getItem("cookify:restored") === "true";
            if (restored) sessionStorage.removeItem("cookify:restored");
        } catch {
            // The login form works without browser storage.
        }
    });
</script>

<main class="page-shell flex min-h-dvh flex-col items-center justify-center gap-5 py-[max(0.875rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:gap-7 sm:py-10">
    <div class="flex items-center gap-3">
        <span class="grid size-11 place-content-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-black/20">
            <ChefHat class="size-6" aria-hidden="true"/>
        </span>
        <span class="cookify text-3xl font-semibold tracking-tight">cookify</span>
    </div>
    {#if restored}
        <p role="status" class="flex w-full max-w-[26rem] items-center justify-center gap-2 rounded-xl border bg-card p-3 text-sm">
            <CircleCheck class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["admin.backups.import.success"]()}
        </p>
    {/if}
    <LoginForm {allowRegistrations} {failed} retry={loadSettings}/>
</main>
