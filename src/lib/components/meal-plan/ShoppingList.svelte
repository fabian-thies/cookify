<script lang="ts">
    import {onMount, tick} from 'svelte';
    import {Check, Plus, Share2, ShoppingCart, Trash2, X} from 'lucide-svelte';
    import {toast} from 'svelte-sonner';
    import ErrorState from '$lib/components/ErrorState.svelte';
    import {Button} from '$lib/components/ui/button';
    import {Input} from '$lib/components/ui/input';
    import SelectComponent from '$lib/components/ui/select/SelectComponent.svelte';
    import {Spinner} from '$lib/components/ui/spinner';
    import {
        addShoppingItem,
        getShoppingList,
        removeShoppingItem,
        setShoppingItemStatus,
        shareShoppingList,
        unshareShoppingList,
    } from '$lib/functions/shopping-list.remote';
    import {m} from '$lib/paraglide/messages';
    import {getLocale} from '$lib/paraglide/runtime.js';
    import {SHOPPING_CATEGORIES, type ShoppingCategory} from '$lib/shopping-list';

    type ShoppingData = Awaited<ReturnType<ReturnType<typeof getShoppingList>['run']>>;
    type Item = ShoppingData['items'][number];

    const {weekStart, planRevision, onClose}: {
        weekStart: string;
        planRevision: number;
        onClose: () => void;
    } = $props();

    let ownerId = $state('');
    let result = $state<{week: string; owner: string; data: ShoppingData}>();
    let loadFailed = $state(false);
    let pending = $state<Record<string, boolean>>({});
    const busy = $derived(Object.keys(pending).length > 0);
    let itemName = $state('');
    let username = $state('');
    let invalidUsername = $state(false);
    let shareOpen = $state(false);
    let userField: HTMLInputElement | null = $state(null);
    let itemField: HTMLInputElement | null = $state(null);
    let request = 0;

    const scope = $derived({ownerId: ownerId || undefined, weekStart});
    const data = $derived(result?.week === weekStart && result.owner === ownerId ? result.data : undefined);
    const done = $derived(data?.items.filter(item => item.checked || item.alreadyHave).length ?? 0);
    const listOptions = $derived([
        {value: '', label: m['mealPlan.shopping.ownList']()},
        ...(result?.data.sharedBy ?? []).map(owner => ({
            value: owner.id,
            label: m['mealPlan.shopping.sharedList']({username: owner.username}),
        })),
    ]);
    const groups = $derived.by(() => {
        if (!data) return [];
        const labels: Record<ShoppingCategory, string> = {
            produce: m['mealPlan.category.produce'](),
            meat_fish: m['mealPlan.category.meatFish'](),
            dairy_eggs: m['mealPlan.category.dairyEggs'](),
            bakery: m['mealPlan.category.bakery'](),
            pantry: m['mealPlan.category.pantry'](),
            frozen: m['mealPlan.category.frozen'](),
            drinks: m['mealPlan.category.drinks'](),
            other: m['mealPlan.category.other'](),
        };
        return SHOPPING_CATEGORIES.map(category => ({
            label: labels[category],
            items: data.items.filter(item => item.category === category),
        })).filter(group => group.items.length > 0);
    });

    async function refresh(resetError = false) {
        if (busy) return;
        const version = ++request;
        const week = weekStart;
        const owner = ownerId;
        const revision = planRevision;
        if (resetError || !data) loadFailed = false;

        try {
            const next = await getShoppingList({ownerId: owner || undefined, weekStart: week}).run();
            if (version !== request || week !== weekStart || owner !== ownerId || revision !== planRevision) return;
            loadFailed = false;
            if (!next.accessible) {
                if (document.getElementById('shopping-list')?.contains(document.activeElement)) {
                    document.getElementById('shopping-title')?.focus();
                }
                result = undefined;
                ownerId = '';
                toast.info(m['mealPlan.shopping.noAccess']());
                return;
            }
            result = {week, owner, data: next};
        } catch {
            if (version === request && week === weekStart && owner === ownerId && revision === planRevision) {
                loadFailed = true;
            }
        }
    }

    $effect(() => {
        ownerId;
        weekStart;
        itemName = '';
        username = '';
        shareOpen = false;
        invalidUsername = false;
    });

    $effect(() => {
        ownerId;
        weekStart;
        planRevision;
        queueMicrotask(() => refresh(true));
    });

    onMount(() => {
        function refreshIfVisible() {
            if (document.visibilityState === 'visible') void refresh();
        }
        const interval = window.setInterval(refreshIfVisible, 8_000);
        document.addEventListener('visibilitychange', refreshIfVisible);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', refreshIfVisible);
        };
    });

    // Independent rows remain usable while another change is being saved.
    async function change(key: string, action: () => Promise<unknown>) {
        if (pending[key]) return;
        pending[key] = true;
        request++;
        try {
            await action();
        } catch {
            toast.error(m['mealPlan.shopping.changeError']());
        } finally {
            delete pending[key];
            await refresh();
        }
    }

    function setStatus(item: Item, status: 'open' | 'bought' | 'have') {
        void change(String(item.id), async () => {
            const applied = await setShoppingItemStatus({
                ...scope, itemId: item.id, status,
                quantity: item.quantity, checked: item.checked, alreadyHave: item.alreadyHave,
            });
            if (!applied) throw new Error('Shopping item changed');
            item.checked = status === 'bought';
            item.alreadyHave = status === 'have';
            if (status !== 'open') item.quantityIncreased = false;
        });
    }

    function addItem(event: SubmitEvent) {
        event.preventDefault();
        const name = itemName.trim();
        if (!name) return;
        itemField?.focus();
        void change('add', async () => {
            await addShoppingItem({...scope, name});
            itemName = '';
            toast.success(m['mealPlan.shopping.added']({name}), {id: 'shopping-item-added'});
        });
    }

    function grant(event: SubmitEvent) {
        event.preventDefault();
        const exactUsername = username.trim();
        if (!exactUsername) return;
        invalidUsername = false;
        userField?.focus();
        void change('share', async () => {
            invalidUsername = !await shareShoppingList({username: exactUsername});
            if (!invalidUsername) username = '';
        });
    }

    async function removeItem(item: Item) {
        const rows = groups.flatMap(group => group.items);
        const index = rows.findIndex(row => row.id === item.id);
        const neighbor = rows[index + 1] ?? rows[index - 1];
        await change(String(item.id), () => removeShoppingItem({...scope, itemId: item.id}));
        await tick();
        if (document.activeElement !== document.body) return;
        const next = neighbor && document.getElementById(`shopping-item-${neighbor.id}`)?.closest('button');
        (next ?? itemField)?.focus();
    }

    async function revoke(memberId: string) {
        await change('share', () => unshareShoppingList({memberId}));
        await tick();
        if (document.activeElement === document.body) userField?.focus();
    }

    function formatQuantity(quantity: number) {
        return quantity.toLocaleString(getLocale(), quantity < 0.01
            ? {maximumSignificantDigits: 2}
            : {maximumFractionDigits: 2});
    }
</script>

<section id="shopping-list" aria-labelledby="shopping-title" class="scrollbar-thin flex min-w-0 flex-1 flex-col gap-3 rounded-2xl border bg-card px-3 pb-3 sm:px-4 sm:pb-4 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:w-[21rem] lg:flex-none lg:overflow-y-auto lg:scroll-pt-20 xl:w-96">
    <header class="flex items-center justify-between gap-2 bg-card pt-3 lg:sticky lg:top-0 lg:z-10 lg:pb-2">
        <div class="min-w-0">
            <h2 id="shopping-title" tabindex="-1" class="rounded-sm text-base font-semibold wrap-anywhere">{m['mealPlan.shoppingList']()}</h2>
            {#if data?.items.length}
                <p role="status" class="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {m['mealPlan.shopping.progress']({done, total: data.items.length})}
                </p>
            {/if}
        </div>
        <div class="flex shrink-0 items-center">
            {#if data && !ownerId}
                <Button
                    aria-expanded={shareOpen}
                    aria-controls={shareOpen ? 'share-details' : undefined}
                    aria-label={m['mealPlan.shopping.share']()}
                    title={m['mealPlan.shopping.share']()}
                    size="icon"
                    variant={shareOpen ? "secondary" : "ghost"}
                    class="size-11 text-primary"
                    onclick={() => shareOpen = !shareOpen}
                >
                    <Share2 class="size-4"/>
                </Button>
            {/if}
            <Button aria-label={m['mealPlan.shopping.close']()} class="size-11 text-muted-foreground" size="icon" variant="ghost" onclick={onClose}>
                <X class="size-4"/>
            </Button>
        </div>
    </header>

    {#if result?.data.sharedBy.length}
        <SelectComponent
            options={listOptions}
            bind:value={ownerId}
            groupLabel={m['mealPlan.shopping.listLabel']()}
            placeholder={m['mealPlan.shopping.ownList']()}
            class="min-h-11 w-full"
            disabled={busy}
        />
    {/if}

    {#if data && !ownerId && shareOpen}
        <div id="share-details" class="grid min-w-0 gap-2.5 rounded-xl border bg-background/50 p-3">
            <h3 class="text-sm font-semibold">{m['mealPlan.shopping.share']()}</h3>
            <p id="share-hint" class="text-sm text-muted-foreground">{m['mealPlan.shopping.shareHint']()}</p>
            <form class="flex min-w-0 flex-wrap gap-2" onsubmit={grant}>
                <Input
                    aria-label={m['mealPlan.shopping.username']()}
                    aria-describedby={invalidUsername ? 'share-hint share-error' : 'share-hint'}
                    aria-invalid={invalidUsername || undefined}
                    placeholder={m['mealPlan.shopping.username']()}
                    bind:ref={userField}
                    bind:value={username}
                    oninput={() => invalidUsername = false}
                    class="h-11 flex-[1_1_10rem]"
                    maxlength={100}
                    autocomplete="off"
                    autocapitalize="none"
                    spellcheck={false}
                    required
                    readonly={pending.share}
                />
                <Button class="h-11 grow" type="submit" size="sm" variant="outline" disabled={pending.share || !username.trim()}>
                    {#if pending.share}<Spinner aria-label={m.loading()}/>{/if}
                    {m['mealPlan.shopping.grant']()}
                </Button>
            </form>
            {#if invalidUsername}
                <p id="share-error" role="alert" class="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{m['mealPlan.shopping.userUnavailable']()}</p>
            {/if}
            {#if data.sharedWith.length}
                <ul class="divide-y">
                    {#each data.sharedWith as member (member.id)}
                        <li class="flex items-center justify-between gap-2 text-sm">
                            <span class="min-w-0 wrap-anywhere">{member.username}</span>
                            <Button
                                aria-label={m['mealPlan.shopping.revoke']({username: member.username})}
                                title={m['mealPlan.shopping.revoke']({username: member.username})}
                                class="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                disabled={pending.share}
                                size="icon"
                                variant="ghost"
                                onclick={() => revoke(member.id)}
                            >
                                <X class="size-4"/>
                            </Button>
                        </li>
                    {/each}
                </ul>
            {/if}
        </div>
    {/if}

    {#if loadFailed}
        <ErrorState message={m['mealPlan.shopping.loadError']()} onRetry={() => refresh(true)}/>
    {:else if !data}
        <div class="flex justify-center py-8"><Spinner aria-label={m.loading()}/></div>
    {:else}
        <form class="flex min-w-0 gap-2" onsubmit={addItem}>
            <Input
                aria-label={m['mealPlan.shopping.itemName']()}
                placeholder={m['mealPlan.shopping.itemName']()}
                bind:ref={itemField}
                bind:value={itemName}
                class="h-11 min-w-0 flex-1"
                maxlength={100}
                readonly={pending.add}
                required
            />
            <Button aria-label={m['mealPlan.shopping.add']()} class="size-11" size="icon" type="submit" disabled={pending.add || !itemName.trim()}>
                {#if pending.add}<Spinner aria-label={m.loading()}/>{:else}<Plus class="size-4"/>{/if}
            </Button>
        </form>

        {#if data.items.length === 0}
            <div class="flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground">
                <ShoppingCart class="size-6" aria-hidden="true"/>
                <p>{m['mealPlan.emptyShoppingList']()}</p>
            </div>
        {:else}
            {#each groups as group (group.label)}
                <div>
                    <h3 class="py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group.label}</h3>
                    <ul class="divide-y">
                        {#each group.items as item (item.id)}
                            {@const complete = item.checked || item.alreadyHave}
                            <li class="flex min-w-0 items-center gap-1 py-0.5">
                                <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={complete}
                                    aria-disabled={pending[item.id] || undefined}
                                    class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg py-2 pl-1 text-left transition-colors hover:bg-accent/50"
                                    onclick={() => setStatus(item, complete ? 'open' : 'bought')}
                                >
                                    <span
                                        aria-hidden="true"
                                        class="grid size-5 shrink-0 place-items-center rounded-full border transition-colors {complete ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground bg-background'}"
                                    >
                                        {#if pending[item.id]}<Spinner class="size-3.5"/>{:else if complete}<Check class="size-3.5"/>{/if}
                                    </span>
                                    <span class="min-w-0 wrap-anywhere">
                                        <span id={`shopping-item-${item.id}`} class="block text-sm font-medium {complete ? 'text-muted-foreground line-through' : ''}">{item.name}</span>
                                        {#if !item.manual && (item.quantity > 0 || item.unit)}
                                            <span class="block text-xs text-muted-foreground">
                                                {[item.quantity > 0 ? formatQuantity(item.quantity) : '', item.unit].filter(Boolean).join(' ')}
                                            </span>
                                        {/if}
                                        {#if item.quantityIncreased}
                                            <span class="mt-0.5 block text-xs font-medium text-primary">{m['mealPlan.quantityIncreased']()}</span>
                                        {/if}
                                    </span>
                                </button>
                                <Button
                                    aria-describedby={`shopping-item-${item.id}`}
                                    aria-pressed={item.alreadyHave}
                                    aria-disabled={pending[item.id] || undefined}
                                    class="h-11 gap-1 px-2 text-xs {item.alreadyHave ? 'bg-primary/15 text-primary' : 'text-muted-foreground'}"
                                    size="sm"
                                    variant="ghost"
                                    onclick={() => setStatus(item, item.alreadyHave ? 'open' : 'have')}
                                >
                                    {#if item.alreadyHave}<Check class="size-3.5" aria-hidden="true"/>{/if}
                                    {m['mealPlan.shopping.alreadyHave']()}
                                </Button>
                                {#if item.manual}
                                    <Button
                                        aria-label={m['mealPlan.shopping.removeItem']({name: item.name})}
                                        class="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                        aria-disabled={pending[item.id] || undefined}
                                        size="icon"
                                        variant="ghost"
                                        onclick={() => removeItem(item)}
                                    >
                                        <Trash2 class="size-4"/>
                                    </Button>
                                {/if}
                            </li>
                        {/each}
                    </ul>
                </div>
            {/each}
        {/if}
    {/if}
</section>
