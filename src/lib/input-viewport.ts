/**
 * Some mobile browsers pan and shrink only the visual viewport above the keyboard.
 * Keep fixed dialogs and the timer within that area, without interfering with zoom.
 */
export function trackInputViewport() {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    // Chromium can resize the layout viewport too. WebKit ignores that option
    // and uses the visual viewport instead.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const initial = meta?.content;
    if (meta && initial && "virtualKeyboard" in navigator && navigator.maxTouchPoints) {
        meta.content = initial + ", interactive-widget=resizes-content";
    }
    let frame = 0;

    function clear() {
        if (!root.hasAttribute("data-keyboard")) return;
        root.removeAttribute("data-keyboard");
        root.style.removeProperty("--visible-top");
        root.style.removeProperty("--visible-height");
    }

    function update() {
        // Ignore small changes caused by collapsing browser toolbars.
        if (!viewport || viewport.scale !== 1 || window.innerHeight - viewport.height < 80) {
            clear();
            return;
        }
        root.setAttribute("data-keyboard", "");
        root.style.setProperty("--visible-top", viewport.offsetTop + "px");
        root.style.setProperty("--visible-height", viewport.height + "px");
    }

    function keepFieldVisible() {
        const field = document.activeElement;
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
        if (viewport && viewport.scale !== 1) return;

        // Focus can precede the keyboard animation. Recheck both ends of
        // the field after layout, including clipping by nested scroll areas.
        const rect = field.getBoundingClientRect();
        const top = viewport?.offsetTop ?? 0;
        const bottom = top + (viewport?.height ?? window.innerHeight);
        const x = rect.left + rect.width / 2;
        if (rect.width < 2 || rect.height < 2) return;
        if (rect.top < top || rect.bottom > bottom ||
            document.elementFromPoint(x, rect.top + 2) !== field ||
            document.elementFromPoint(x, rect.bottom - 2) !== field) {
            field.scrollIntoView({block: field.type === "search" ? "start" : "center", inline: "nearest", behavior: "instant"});
        }
    }

    function resize() {
        update();
        cancelAnimationFrame(frame);
        // Chromium can report the new visual height one frame before it
        // applies the corresponding dvh sizes to the dialog's scroll area.
        frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(keepFieldVisible);
        });
    }

    update();
    window.addEventListener("resize", resize);
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", update);
    return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("resize", resize);
        viewport?.removeEventListener("resize", resize);
        viewport?.removeEventListener("scroll", update);
        if (meta && initial && meta.content !== initial) meta.content = initial;
        clear();
    };
}
