<script lang="ts">
    import General from "$lib/components/settings/form/General.svelte";
    import DeleteAccount from "$lib/components/settings/DeleteAccount.svelte";
    import CookbookExport from "$lib/components/settings/CookbookExport.svelte";
    import Passkey from "$lib/components/settings/Passkey.svelte";
    import {m} from "$lib/paraglide/messages";
    import type {PageProps} from "./$types";

    const {data}: PageProps = $props();
    let deleted = $state(false);
</script>

<svelte:head>
    <title>{m["nav.settings"]()} · Cookify</title>
</svelte:head>

<div class="mx-auto flex max-w-3xl flex-col gap-5 lg:max-w-none lg:gap-6">
    <h1 class="page-title">{m["nav.settings"]()}</h1>

    <div class="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)] lg:gap-6">
        <General user={data.user} {deleted}/>
        <div class="grid min-w-0 grid-cols-1 gap-5 lg:gap-6">
            <Passkey passkeys={data.passkeys}/>
            <CookbookExport/>
        </div>
    </div>

    <DeleteAccount username={data.user.username} onDeleted={() => deleted = true}/>
</div>
