<script lang="ts">
    import '../app.css';
    import {onMount} from 'svelte';
    import {provideInstallPrompt} from '$lib/components/pwa/install.svelte';
    import {trackInputViewport} from '$lib/input-viewport';
    import {registerServiceWorker} from '$lib/pwa';

    let {children} = $props();

    provideInstallPrompt();
    onMount(registerServiceWorker);
    onMount(trackInputViewport);
</script>

{@render children()}
