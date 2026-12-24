<script lang="ts">
    import {page} from "$app/state";
    import {m} from "$lib/paraglide/messages";
    import {isActive, navigation} from "./navigation";
</script>

<nav
    aria-label={m["nav.navigation"]()}
    class="fixed inset-x-0 bottom-0 z-40 h-(--mobile-nav-height) border-t bg-card/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-xl lg:hidden"
>
    <ul class="mx-auto grid h-full max-w-2xl grid-cols-5">
        {#each navigation as item}
            {@const active = isActive(page.url.pathname, item.href)}
            <li class="min-w-0">
                <a
                    aria-current={active ? "page" : undefined}
                    class="flex h-full flex-col items-center justify-center gap-1 rounded-lg leading-tight transition-colors focus-visible:-outline-offset-2 {active ? 'font-semibold text-primary' : 'font-medium text-muted-foreground hover:text-foreground active:bg-accent'}"
                    href={item.href}
                >
                    <span class="flex h-7 w-12 items-center justify-center rounded-full {active ? 'bg-primary/15' : ''}">
                        <item.icon class="size-5" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true"/>
                    </span>
                    <span class="nav-text whitespace-nowrap">
                        {#if item.short}
                            <span class={item.href === "/meal-plan" ? "min-[27.5rem]:hidden" : "min-[23.5rem]:hidden"}>{item.short()}</span>
                            <span class={item.href === "/meal-plan" ? "max-[27.5rem]:hidden" : "max-[23.5rem]:hidden"}>{item.label()}</span>
                        {:else}
                            {item.label()}
                        {/if}
                    </span>
                </a>
            </li>
        {/each}
    </ul>
</nav>

<style>
    .nav-text { font-size: clamp(11px, 3.2vw, 0.75rem); }

    @media (max-height: 30rem) and (min-width: 32rem) {
        a { flex-direction: row; }
        a > span:first-child { width: 1.5rem; }
    }

    @media (max-height: 30rem) and (32rem <= width < 36rem) {
        a { gap: 0.125rem; }
        .nav-text { font-size: 0.6875rem; }
    }
</style>
