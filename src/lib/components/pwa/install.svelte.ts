import {createContext, onMount} from 'svelte';
import {toast} from 'svelte-sonner';
import {m} from '$lib/paraglide/messages';
import {isStandalone} from '$lib/pwa';

interface BeforeInstallPromptEvent extends Event {
    prompt(): Promise<void>;
    userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

const DISMISS_KEY = 'cookify-install-dismissed-at';
const DISMISS_DAYS = 30;

const [getInstallPrompt, setInstallPrompt] = createContext<{
    available: boolean;
    install: () => Promise<void>;
    dismiss: () => void;
}>();

export {getInstallPrompt};

// The browser may offer installation before client-side login or on a shared
// link. Capture it for the lifetime of the root layout, outside individual pages.
export function provideInstallPrompt() {
    let promptEvent = $state<BeforeInstallPromptEvent | null>(null);

    function wasRecentlyDismissed(): boolean {
        try {
            const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
            return Date.now() - dismissedAt < DISMISS_DAYS * 86_400_000;
        } catch {
            return false;
        }
    }

    function rememberDismissal(): void {
        try {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
            // Storage can be unavailable in private/blocked contexts.
        }
    }

    onMount(() => {
        if (isStandalone()) return;

        const onBeforeInstall = (event: Event) => {
            event.preventDefault();
            if (!wasRecentlyDismissed()) promptEvent = event as BeforeInstallPromptEvent;
        };

        const onInstalled = () => {
            promptEvent = null;
            try {
                localStorage.removeItem(DISMISS_KEY);
            } catch {
                // Ignore storage errors.
            }
            toast.success(m['pwa.installed']());
        };

        window.addEventListener('beforeinstallprompt', onBeforeInstall);
        window.addEventListener('appinstalled', onInstalled);

        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstall);
            window.removeEventListener('appinstalled', onInstalled);
        };
    });

    async function install(): Promise<void> {
        if (!promptEvent) return;

        const event = promptEvent;
        promptEvent = null;

        try {
            await event.prompt();
            const choice = await event.userChoice;
            if (choice.outcome !== 'accepted') rememberDismissal();
        } catch {
            toast.error(m["pwa.installFailed"]());
        }
    }

    function dismiss(): void {
        promptEvent = null;
        rememberDismissal();
    }

    setInstallPrompt({get available() { return !!promptEvent; }, install, dismiss});
}
