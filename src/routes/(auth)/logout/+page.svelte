<script lang="ts">
    import {LogOut} from "lucide-svelte";
    import {Button} from "$lib/components/ui/button";
    import {clearOfflineRecipes} from "$lib/offline-recipes";
    import {m} from "$lib/paraglide/messages";
</script>

<svelte:head>
    <title>{m.logout()} · Cookify</title>
</svelte:head>

<main class="page-shell grid min-h-dvh place-items-center py-8">
    <form method="post" action="/logout" onsubmit={clearOfflineRecipes}
          class="flex w-full max-w-md flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-7">
        <h1 class="section-title">{m["account.logoutConfirm"]()}</h1>
        <p class="text-sm leading-relaxed text-muted-foreground">{m["account.offlineWarning"]()}</p>
        <div class="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button href="/" variant="outline">{m["actions.cancel"]()}</Button>
            <Button type="submit"><LogOut aria-hidden="true"/>{m.logout()}</Button>
        </div>
    </form>
</main>
