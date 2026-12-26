# VUE SKILLS
Checked: 2026-12-26. Stable line is Vue 3.5; 3.6 (Vapor mode) was still a release candidate on 2026-12-11.

## Purpose
Build Vue 3 apps with `<script setup>`, composables, typed props, routing and Pinia in a feature-first structure. A verified result type-checks, keeps reactivity intact and cleans up side effects.

## Scope & Triggers
- **Use when:** `.vue` files, Composition API, Vue Router, Pinia, Nuxt basics, Options API conversion.
- **Do NOT use when:** React or Svelte projects.

## 1. Non-Negotiable Guardrails
- Use `<script setup>` for new components; follow the existing style when editing old ones.
- Never `v-html` untrusted content.
- Never mutate props.
- `v-for` needs a stable `:key`; never put `v-if` and `v-for` on the same element.
- Route guards are convenience only; the server authorizes.
- Do not ship 3.6 release candidates to production without the user's approval.

## 2. Structure
```text
src/app/ (main, App.vue, router)
src/features/orders/ (views, components, composables, api, store)
src/shared/ (ui, lib, composables)
```

## 3. Component Pattern
```vue
<script setup lang="ts">
import { computed, useTemplateRef, onMounted } from "vue";

const { items, title = "Orders" } = defineProps<{ items: { id: string; name: string }[]; title?: string }>();
const emit = defineEmits<{ select: [id: string] }>();
const query = defineModel<string>("query", { default: "" });
const input = useTemplateRef<HTMLInputElement>("search");

const visible = computed(() =>
  items.filter((i) => i.name.toLowerCase().includes(query.value.toLowerCase()))
);
onMounted(() => input.value?.focus());
</script>

<template>
  <section>
    <h2>{{ title }}</h2>
    <label for="q">Search</label>
    <input id="q" ref="search" v-model="query" />
    <ul v-if="visible.length">
      <li v-for="item in visible" :key="item.id">
        <button type="button" @click="emit('select', item.id)">{{ item.name }}</button>
      </li>
    </ul>
    <p v-else>No matches</p>
  </section>
</template>

<style scoped>
ul { list-style: none; padding: 0; }
</style>
```

## 4. Reactivity Rules
- `ref` for any value (use `.value` in script). `reactive` for objects you never reassign.
- Destructuring a `reactive` object loses reactivity → `toRefs`.
- Destructured `defineProps` stays reactive in 3.5; when passing one to a watcher or composable, wrap it in a getter: `() => title`.
- `computed` for derivation; `watch` for side effects; `watchEffect` when dependencies are obvious.
- `shallowRef` for large immutable data or third-party instances.

```ts
watch(() => route.params.id, async (id) => {
  const controller = new AbortController();
  onWatcherCleanup(() => controller.abort());
  order.value = await api.getOrder(String(id), controller.signal);
}, { immediate: true });
```

## 5. Composables
```ts
export function useAsync<T>(task: () => Promise<T>) {
  const data = shallowRef<T | null>(null);
  const error = shallowRef<Error | null>(null);
  const pending = ref(false);
  async function run() {
    pending.value = true;
    error.value = null;
    try { data.value = await task(); }
    catch (e) { error.value = e as Error; }
    finally { pending.value = false; }
  }
  return { data, error, pending, run };
}
```
- Name `useX`, call synchronously in setup, register cleanup with `onUnmounted` or `onScopeDispose`.
- Accept refs or getters and read them with `toValue`.

## 6. Routing
```ts
import { createRouter, createWebHistory } from "vue-router";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: () => import("@/features/home/HomeView.vue") },
    { path: "/orders/:id", component: () => import("@/features/orders/OrderView.vue"), props: true, meta: { auth: true } },
    { path: "/:pathMatch(.*)*", component: () => import("@/shared/ui/NotFound.vue") },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.auth && !auth.user) return { path: "/login", query: { next: to.fullPath } };
});
```
- Validate `next` is a local path before redirecting.
- The same component is reused when only params change; watch the param.

## 7. State With Pinia
```ts
export const useCartStore = defineStore("cart", () => {
  const lines = ref<Record<string, number>>({});
  const count = computed(() => Object.values(lines.value).reduce((a, b) => a + b, 0));
  function add(id: string) { lines.value[id] = (lines.value[id] ?? 0) + 1; }
  function clear() { lines.value = {}; }
  return { lines, count, add, clear };
});
```
- Destructure state with `storeToRefs(store)`; actions can be destructured directly.
- Server data: TanStack Vue Query, not Pinia.

## 8. Templates and Built-ins
- `v-if` removes, `v-show` hides.
- `<Teleport to="body">` for overlays, `<KeepAlive>` for tab state, `<Transition>` for enter/leave, `<Suspense>` is still experimental.
- `provide`/`inject` with typed `InjectionKey` for deep trees.
- `useId()` for label and input ids.

## 9. Nuxt Notes
- Use `useFetch`/`useAsyncData` rather than raw `$fetch` in setup to avoid double fetching.
- Server routes live in `server/api`; authorize there.
- `useState` instead of module-level refs during server rendering.
- `runtimeConfig` private keys stay on the server; only `public` reaches the browser.

## 10. Performance
- Lazy route components and `defineAsyncComponent`.
- `v-memo` and `v-once` only where measured.
- Virtualize long lists.

## 11. Setup and Verification
```sh
npm create vue@latest
```
- [ ] `npx vue-tsc --noEmit` and `npm run build` pass.
- [ ] No Vue warnings in the console.
- [ ] Deep links refresh correctly (SPA fallback on the host).
- [ ] Listeners and timers are removed on unmount.

## Gotchas
- **UI not updating:** reassigned a `reactive` variable → use `ref`.
- **Forgot `.value`:** condition on a ref object is always truthy.
- **Stale page after param change:** component reused → watch or key the router view.
- **Store used before `app.use(pinia)`:** call stores inside setup or guards.
- **Scoped style not reaching child:** use `:deep()` sparingly.
