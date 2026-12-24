// Inline feedback can appear below the fold or behind the mobile navigation.
// The page's scroll padding already accounts for both navigation bars.
export function revealNotice(notice: HTMLElement) {
    const frame = requestAnimationFrame(() => {
        const area = notice.closest("section, form");
        if (!area || !notice.getClientRects().length) return;

        // A slow response must not pull the user back to an abandoned form.
        const active = document.activeElement;
        if (active && active !== document.body && !area.contains(active)) return;
        const bounds = area.getBoundingClientRect();
        if (bounds.top >= window.innerHeight || bounds.bottom <= 0) return;

        notice.scrollIntoView({block: "nearest", inline: "nearest", behavior: "instant"});
    });
    return () => cancelAnimationFrame(frame);
}
