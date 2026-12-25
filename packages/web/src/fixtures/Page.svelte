<script>
  import { skeleton } from '../svelte.ts';

  let { initial } = $props();
  let state = $state({ name: 'Sample', active: false, shown: true, attached: true, ...initial });

  export function update(next) {
    Object.assign(state, next);
  }
</script>

{#if state.shown}
  <div
    id="host"
    class={['card', { active: state.active }]}
    {@attach state.attached && skeleton(state.options)}
  >
    <h3>{state.name}</h3>
    {#if state.name !== 'Sample'}<p>Bio</p>{/if}
  </div>
{/if}
