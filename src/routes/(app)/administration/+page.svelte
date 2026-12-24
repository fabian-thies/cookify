<script lang="ts">
    import {onMount, untrack} from "svelte";
    import {afterNavigate, beforeNavigate, invalidateAll, replaceState} from "$app/navigation";
    import {page} from "$app/state";
    import {Database, ShieldCheck, Sparkles, Tags, Users} from "lucide-svelte";
    import {toast} from "svelte-sonner";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import General from "$lib/components/administration-settings/form/General.svelte";
    import TagManager from "$lib/components/administration-settings/TagManager.svelte";
    import Backups from "$lib/components/administration-settings/Backups.svelte";
    import * as Tabs from "$lib/components/ui/tabs";
    import {getAllowRegistrations, updateAllowRegistrations, updateAiEnabled} from "$lib/functions/site.remote";
    import {m} from "$lib/paraglide/messages";
    import DataTable from "./data-table.svelte";
    import type {PageProps} from "./$types";

    const {data}: PageProps = $props();
    const sections = [
        {key: "account", label: m["admin.tabs.general"], icon: ShieldCheck},
        {key: "users", label: m["admin.tabs.users"], icon: Users},
        {key: "tags", label: m["admin.tabs.tags"], icon: Tags},
        {key: "backups", label: m["admin.tabs.backups"], icon: Database},
        {key: "ai", label: m["admin.tabs.ai"], icon: Sparkles}
    ] as const;
    type Preference = "account" | "ai";
    let restored = $state(false);
    let ready = $state(false);
    let active = $state<string>(untrack(() => sectionFor(page.url)));
    // Bits UI keeps the contents of hidden tabs mounted. Only request the lists
    // when first opened, then preserve the search while switching sections.
    const visited = $state<Record<string, boolean>>({});
    $effect(() => {visited[active] = true;});
    let allow = $state(false);
    let originalAllow = $state<boolean>();
    let loadFailed = $state(false);
    let ai = $state(untrack(() => data.ai.enabled));
    let saving = $state<Preference>();
    let failed = $state<Preference>();
    const changes = $derived({
        account: originalAllow !== undefined && allow !== originalAllow,
        ai: data.ai.configured && ai !== data.ai.enabled
    });
    const dirty = $derived(changes.account || changes.ai);

    function sectionFor(url: URL) {
        const tab = url.searchParams.get("tab");
        return sections.find(section => section.key === tab)?.key ?? "account";
    }

    function choose(tab: string) {
        const url = new URL(window.location.href);
        if (tab === "account") url.searchParams.delete("tab");
        else url.searchParams.set("tab", tab);
        replaceState(url, page.state);
    }

    afterNavigate(() => {active = sectionFor(new URL(window.location.href));});

    async function loadRegistrations() {
        loadFailed = false;
        try {
            allow = originalAllow = await getAllowRegistrations().run();
        } catch {
            loadFailed = true;
        }
    }

    onMount(() => {
        ready = true;
        queueMicrotask(loadRegistrations);
    });

    async function save(key: Preference) {
        if (saving || !changes[key]) return;
        saving = key;
        failed = undefined;
        try {
            if (key === "account") {
                await updateAllowRegistrations({value: allow});
                originalAllow = allow;
            } else {
                await updateAiEnabled({value: ai});
                await invalidateAll();
            }
            toast.success(m["admin.saved"]());
        } catch {
            failed = key;
        } finally {
            saving = undefined;
        }
    }

    beforeNavigate(({cancel, willUnload}) => {
        if (!willUnload && dirty && !window.confirm(m["settings.profile.unsaved"]())) cancel();
    });

    function beforeUnload(event: BeforeUnloadEvent) {
        if (restored || !dirty) return;
        event.preventDefault();
        event.returnValue = "";
    }
</script>

<svelte:window onbeforeunload={beforeUnload}/>

<svelte:head>
    <title>{sections.find(section => section.key === active)?.label()} · {m["admin.title"]()} · Cookify</title>
</svelte:head>

<div class="flex min-w-0 flex-col gap-5">
    <header class="space-y-1">
        <h1 class="page-title">{m["admin.title"]()}</h1>
        <p class="text-sm leading-relaxed text-muted-foreground">{m["admin.description"]()}</p>
    </header>

    <Tabs.Root bind:value={active} onValueChange={choose} class="min-w-0 gap-4 sm:gap-5">
        <Tabs.List aria-label={m["admin.sectionLabel"]()} class="grid h-auto w-full grid-cols-6 gap-1 rounded-xl border bg-card p-1 md:grid-cols-5">
            {#each sections as section, index}
                <Tabs.Trigger value={section.key} disabled={!ready}
                    class="relative h-auto min-h-11 min-w-0 flex-col gap-1 rounded-lg px-0.5 py-2 text-center text-xs whitespace-normal transition-colors hover:bg-accent dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-primary/15 dark:data-[state=active]:text-primary sm:px-2 sm:text-sm max-[19rem]:col-span-3 max-[14rem]:col-span-full max-[14rem]:flex-row md:col-span-1 lg:flex-row lg:gap-2 {index < 3 ? 'col-span-2' : 'col-span-3'}">
                    <section.icon class="size-[1.125rem]" aria-hidden="true"/>
                    <span class="max-w-full wrap-anywhere">{section.label()}</span>
                    {#if (section.key === "account" || section.key === "ai") && changes[section.key]}
                        <span class="absolute top-2 right-2 size-1.5 rounded-full bg-primary">
                            <span class="sr-only">{m["admin.changed"]()}</span>
                        </span>
                    {/if}
                </Tabs.Trigger>
            {/each}
        </Tabs.List>

        <Tabs.Content value="account" class="min-w-0 rounded-2xl">
            {#if loadFailed}
                <ErrorState onRetry={loadRegistrations}/>
            {:else if originalAllow === undefined}
                <p role="status" class="p-8 text-center text-muted-foreground">{m.loading()}</p>
            {:else}
                <General type="account" bind:enabled={allow} changed={changes.account} busy={!!saving}
                         failed={failed === "account"} onSave={() => save("account")}/>
            {/if}
        </Tabs.Content>
        <Tabs.Content value="users" class="min-w-0 rounded-2xl">
            {#if visited.users}<DataTable currentUserId={data.user.id}/>{/if}
        </Tabs.Content>
        <Tabs.Content value="tags" class="min-w-0 rounded-2xl">
            {#if visited.tags}<TagManager/>{/if}
        </Tabs.Content>
        <Tabs.Content value="backups" class="min-w-0 rounded-2xl">
            <Backups limits={data.backup} onRestored={() => restored = true}/>
        </Tabs.Content>
        <Tabs.Content value="ai" class="min-w-0 rounded-2xl">
            <General type="ai" configured={data.ai.configured} bind:enabled={ai} changed={changes.ai}
                     busy={!!saving} failed={failed === "ai"} onSave={() => save("ai")}/>
        </Tabs.Content>
    </Tabs.Root>
</div>
