<script lang="ts">
    import '../app.css';
    import {onMount} from 'svelte';
    import InstallPrompt from '$lib/components/pwa/InstallPrompt.svelte';
    import {trackInputViewport} from '$lib/input-viewport';
    import {registerServiceWorker} from '$lib/pwa';

    let {children} = $props();

    onMount(registerServiceWorker);
    onMount(trackInputViewport);
</script>

{@render children()}
<InstallPrompt/>
