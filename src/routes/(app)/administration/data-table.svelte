<script lang="ts">
    import {onMount, tick} from "svelte";
    import {Settings, ShieldCheck, Users} from "lucide-svelte";
    import ErrorState from "$lib/components/ErrorState.svelte";
    import SearchField from "$lib/components/SearchField.svelte";
    import {Button} from "$lib/components/ui/button";
    import * as Table from "$lib/components/ui/table";
    import {getUsers} from "$lib/functions/user.remote";
    import {m} from "$lib/paraglide/messages";
    import {getLocale} from "$lib/paraglide/runtime";
    import type {PublicUser} from "$lib/server/db/schema";
    import {matchingUsers, userColumns} from "./columns";
    import DataTableActions from "./data-table-actions.svelte";

    const {currentUserId}: {currentUserId: string} = $props();

    let users = $state<PublicUser[]>([]);
    let search = $state("");
    let input = $state<HTMLInputElement>();
    let loading = $state(true);
    let failed = $state(false);
    const filtered = $derived(matchingUsers(users, search, getLocale()));

    async function load() {
        loading = true;
        failed = false;
        try {
            users = await getUsers().run();
        } catch {
            failed = true;
        } finally {
            loading = false;
        }
    }

    async function changed(id: string, email?: string) {
        const index = filtered.findIndex(user => user.id === id);
        users = email ? users.map(user => user.id === id ? {...user, email} : user) : users.filter(user => user.id !== id);
        await tick();
        if (filtered.some(user => user.id === id)) return;
        const nextId = filtered[index]?.id ?? filtered[index - 1]?.id;
        (document.getElementById("actions-" + nextId) ?? input)?.focus();
    }

    onMount(() => queueMicrotask(load));
</script>

{#snippet role(admin: boolean)}
    <span class="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium {admin ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}">
        {#if admin}<ShieldCheck class="size-3.5 shrink-0" aria-hidden="true"/>{/if}
        {admin ? m["admin.users.administrator"]() : m["admin.users.member"]()}
    </span>
{/snippet}

<section class="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-3.5 sm:p-5 lg:p-6">
    <div class="grid min-w-0 grid-cols-1 items-center gap-3 md:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
        <h2 class="section-title flex items-center gap-2.5">
            <Users class="size-5 shrink-0 text-primary" aria-hidden="true"/>
            {m["admin.users.title"]()}
            {#if !loading && !failed}
                <span class="text-sm font-normal text-muted-foreground" aria-hidden="true">({filtered.length})</span>
            {/if}
        </h2>
        <SearchField bind:ref={input} bind:value={search} label={m["admin.users.search"]()}/>
    </div>

    {#if loading}
        <p role="status" class="py-8 text-center text-sm text-muted-foreground">{m.loading()}</p>
    {:else if failed}
        <ErrorState message={m["admin.users.loadError"]()} onRetry={load}/>
    {:else if !filtered.length}
        <p role="status" class="rounded-xl border border-dashed px-3 py-8 text-center text-sm text-muted-foreground">{m["admin.users.none"]()}</p>
    {:else}
        <p role="status" class="sr-only">{m["admin.users.count"]({count: filtered.length})}</p>
        <Table.Root class="table-fixed" aria-label={m["admin.users.title"]()}>
            <Table.Header>
                <Table.Row class="bg-muted/50">
                    {#each userColumns as column}
                        <Table.Head scope="col" class={"h-11 whitespace-normal wrap-anywhere px-1 text-sm text-muted-foreground md:px-3 " + column.width}>
                            {column.label()}
                        </Table.Head>
                    {/each}
                </Table.Row>
            </Table.Header>
            <Table.Body>
                {#each filtered as user (user.id)}
                    {@const own = user.id === currentUserId}
                    <Table.Row>
                        <Table.Cell class="space-y-1.5 py-3.5 pl-1 whitespace-normal wrap-anywhere md:px-3">
                            <div class="flex flex-wrap items-center gap-2">
                                <a href={"/profile/" + user.id} class="-my-1.5 inline-flex min-h-8 min-w-0 items-center rounded font-semibold underline-offset-4 hover:text-primary hover:underline pointer-coarse:-mt-3 pointer-coarse:min-h-11">{user.username}</a>
                                {#if own}<span class="text-xs text-muted-foreground">({m["admin.users.self"]()})</span>{/if}
                            </div>
                            <p class="text-sm md:hidden">{user.email}</p>
                            <p class="text-xs text-muted-foreground">ID · {user.id}</p>
                            <div class="md:hidden">{@render role(user.administrator)}</div>
                        </Table.Cell>
                        <Table.Cell class="hidden px-3 whitespace-normal wrap-anywhere md:table-cell">{user.email}</Table.Cell>
                        <Table.Cell class="hidden px-3 whitespace-normal md:table-cell">{@render role(user.administrator)}</Table.Cell>
                        <Table.Cell class="px-1 text-right md:px-3">
                            {#if own}
                                <Button id={"actions-" + user.id} href="/settings" variant="ghost" size="icon" class="size-11"
                                        aria-label={m["nav.settings"]()} title={m["nav.settings"]()}>
                                    <Settings aria-hidden="true"/>
                                </Button>
                            {:else}
                                <DataTableActions {user} onChanged={changed} emailTaken={email => users.some(item => item.id !== user.id && item.email === email)}/>
                            {/if}
                        </Table.Cell>
                    </Table.Row>
                {/each}
            </Table.Body>
        </Table.Root>
    {/if}
</section>
