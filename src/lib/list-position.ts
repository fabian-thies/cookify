import {onDestroy, tick} from "svelte";
import {replaceState} from "$app/navigation";
import {page} from "$app/state";
import type {Snapshot} from "@sveltejs/kit";

// Profiles and collections filter their already-loaded items locally. Keep
// their query in history so returning to a card also restores its result set.
export const listSearch = {
    get value() {
        // SvelteKit keeps page.url at the last full navigation on replaceState.
        return page.state.listSearch ?? page.url.searchParams.get("q")?.slice(0, 100) ?? "";
    },
    set value(value: string) {
        if (value === this.value) return;
        const url = new URL(window.location.href);
        if (value) url.searchParams.set("q", value);
        else url.searchParams.delete("q");
        replaceState(url, {...page.state, listSearch: value});
    }
};

type Position = {
    count: number;
    item?: string;
    index: number;
    top: number;
    scroll: number;
    focused: boolean;
};

function cards() {
    return Array.from(document.querySelectorAll<HTMLAnchorElement>("main a[data-list-item]"));
}

/**
 * SvelteKit restores the scroll offset before async lists have their final height.
 * Remember only a card reference and its position. Always fetch current, authorized
 * data again, including on a history traversal after an account switch.
 */
export function createListPosition() {
    let pending: Position | undefined;
    onDestroy(() => { pending = undefined; });

    const snapshot: Snapshot<Position> = {
        capture() {
            const links = cards();
            const focused = links.find(link => link === document.activeElement);
            const anchor = focused ?? links.find(link => link.getBoundingClientRect().top >= 0);
            return {
                count: links.length,
                item: anchor?.dataset.listItem,
                index: anchor ? links.indexOf(anchor) : -1,
                top: anchor?.getBoundingClientRect().top ?? 0,
                scroll: window.scrollY,
                focused: !!focused
            };
        },
        restore(position) {
            pending = position;
            // A fast response can finish before the router restores its snapshot.
            // If the list is already rendered, there is no further request to wait for.
            if (document.querySelector("main a[data-list-item]")) void resume();
        }
    };

    async function resume() {
        if (!pending) return;
        await tick();
        const position = pending;
        if (!position) return;
        pending = undefined;
        // The user may already be typing a new search while the response arrives.
        if (document.activeElement && document.activeElement !== document.body) return;

        const links = cards();
        const item = links.find(link => link.dataset.listItem === position.item) ?? links[position.index];
        if (!item || position.top >= window.innerHeight) {
            window.scrollTo({top: position.scroll, behavior: "instant"});
            return;
        }
        window.scrollBy({top: item.getBoundingClientRect().top - position.top, behavior: "instant"});
        if (position.focused) {
            item.focus({preventScroll: true});
            item.scrollIntoView({block: "nearest", behavior: "instant"});
        }
    }

    return {
        snapshot,
        get count() {
            return pending?.count ?? 0;
        },
        resume
    };
}
