<script lang="ts">
    import {onMount} from "svelte";
    import * as Avatar from "$lib/components/ui/avatar/index.js";
    import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
    import {Button} from "$lib/components/ui/button";
    import {ChefHat, CloudOff, LogOut, Plus, Settings, ShieldCheck, User} from "lucide-svelte";
    import type {PublicUser} from "$lib/server/db/schema";
    import {m} from "$lib/paraglide/messages";
    import {page} from "$app/state";
    import {imageVariantUrl} from "$lib/images";
    import {clearOfflineRecipes} from "$lib/offline-recipes";
    import {isActive, navigation} from "./navigation";

    const {user}: {user: PublicUser} = $props();
    let ready = $state(false);
    onMount(() => {ready = true;});
    const path = $derived(page.url.pathname);
    const accountLinks = $derived([
        {href: `/profile/${user.id}`, label: m["nav.profile"](), icon: User},
        {href: "/offline", label: m["offline.savedRecipes"](), icon: CloudOff},
        {href: "/settings", label: m["nav.settings"](), icon: Settings},
        ...(user.administrator ? [{href: "/administration", label: m["admin.title"](), icon: ShieldCheck}] : [])
    ]);
</script>

{#snippet avatar()}
    <Avatar.Root aria-hidden="true" class="size-9 bg-accent ring-1 ring-border transition group-hover:ring-primary/60">
        {#if user.avatar}
            <Avatar.Image alt="" decoding="async" src={imageVariantUrl(user.avatar, "thumb")}/>
        {/if}
        <Avatar.Fallback class="text-xs font-semibold">
            <span data-initials={user.username.slice(0, 2).toUpperCase()} class="before:content-[attr(data-initials)]"></span>
        </Avatar.Fallback>
    </Avatar.Root>
{/snippet}

<header class="sticky top-0 z-40 border-b border-border/80 bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
    <a class="skip-link" href="#main-content">{m["a11y.skipToContent"]()}</a>
    <div class="page-shell flex min-h-15 items-center justify-between gap-3 py-1.5 lg:grid lg:min-h-[4.5rem] lg:grid-cols-[1fr_auto_1fr] lg:py-3">
        <a class="cookify flex min-h-11 justify-self-start shrink-0 items-center gap-2 rounded-lg text-2xl font-semibold tracking-tight transition hover:text-primary" href="/">
            <ChefHat class="size-6 text-primary" strokeWidth={1.8} aria-hidden="true"/>
            cookify
        </a>
        <nav class="hidden lg:block" aria-label={m["nav.navigation"]()}>
            <ul class="flex items-center gap-1">
                {#each navigation as link}
                    {@const active = isActive(path, link.href)}
                    <li>
                        <a
                            class="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors xl:px-4 {active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
                            aria-current={active ? "page" : undefined}
                            href={link.href}
                        >{link.label()}</a>
                    </li>
                {/each}
            </ul>
        </nav>

        <div class="flex items-center justify-self-end gap-2 lg:gap-3">
            {#if path !== "/recipe/create" && path !== "/"}
                <Button aria-label={m["nav.create"]()} href="/recipe/create" class="size-11 rounded-full p-0 min-[70rem]:w-auto min-[70rem]:rounded-xl min-[70rem]:px-4" variant="outline">
                    <Plus class="size-5 lg:size-4" aria-hidden="true"/>
                    <span class="hidden min-[70rem]:inline">{m["nav.create"]()}</span>
                </Button>
            {/if}

            <DropdownMenu.Root>
                <DropdownMenu.Trigger
                    disabled={!ready}
                    class="group flex size-11 shrink-0 items-center justify-center rounded-full"
                    aria-label={`${m["nav.profile"]()} · ${user.username}`}
                >
                    {@render avatar()}
                </DropdownMenu.Trigger>
                <DropdownMenu.Content aria-label={m["nav.profile"]()} align="end" class="w-72" sideOffset={6}>
                    <DropdownMenu.Label class="font-normal">
                        <div class="flex items-center gap-3 py-1">
                            {@render avatar()}
                            <div class="min-w-0">
                                <p class="text-sm font-semibold">{user.username}</p>
                                <p class="mt-1 text-xs text-muted-foreground">{user.email}</p>
                            </div>
                        </div>
                    </DropdownMenu.Label>
                    <DropdownMenu.Separator/>
                    <DropdownMenu.Group>
                        {#each accountLinks as link}
                            <DropdownMenu.Item class="gap-3 rounded-lg px-3 py-2.5">
                                {#snippet child({props})}
                                    <a {...props} href={link.href} aria-current={path === link.href ? "page" : undefined}>
                                        <link.icon class="size-4 shrink-0" aria-hidden="true"/>
                                        {link.label}
                                    </a>
                                {/snippet}
                            </DropdownMenu.Item>
                        {/each}
                    </DropdownMenu.Group>
                    <DropdownMenu.Separator/>
                    <form method="post" action="/logout" onsubmit={clearOfflineRecipes}>
                        <DropdownMenu.Item variant="destructive" class="w-full gap-3 rounded-lg px-3 py-2.5">
                            {#snippet child({props})}
                                <button {...props} type="submit">
                                    <LogOut class="size-4" aria-hidden="true"/>
                                    {m["logout"]()}
                                </button>
                            {/snippet}
                        </DropdownMenu.Item>
                    </form>
                </DropdownMenu.Content>
            </DropdownMenu.Root>
        </div>
    </div>
</header>

<style>
    @media (max-width: 19.999rem) {
        .cookify { font-size: calc(6 * var(--spacing)); }
    }
    @media (max-height: 30rem) {
        header { position: relative; }
    }
</style>
