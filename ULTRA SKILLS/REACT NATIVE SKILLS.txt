# REACT NATIVE SKILLS
Checked: 2026-12-26. Expo SDK 58 (React Native 0.88) is the recent release. Check `package.json` and the Expo changelog first.

## Purpose
Build cross-platform apps with Expo: file-based navigation, native-feeling UI, safe storage, native modules and cloud builds. A verified result runs as a release build on a real device.

## Scope & Triggers
- **Use when:** React Native or Expo apps, navigation, lists, device features, EAS builds.
- **Do NOT use when:** wrapping an existing web app (CAPACITOR), Dart (FLUTTER).

## 1. Non-Negotiable Guardrails
- Use Expo unless the project is already bare.
- Install native libraries with `npx expo install`, not plain `npm install`, to match the SDK.
- `EXPO_PUBLIC_` values are public.
- Tokens go in `expo-secure-store`, never AsyncStorage.
- No DOM elements; text must be inside `<Text>`.
- New Architecture is the only architecture in current versions; check library support.

## 2. Setup
```sh
npx create-expo-app@latest shop-app
cd shop-app
npx expo start
```
- SDK 58 needs Node 22.13+, 24.3+ or 26+ (no odd majors).
- On a phone-only workflow Metro may be heavy or fail on Alpine. Build in the cloud with EAS and test the installed app.
- Expo Go only includes certain native modules; custom native code needs a development build.

## 3. Structure (Expo Router)
```text
app/_layout.tsx
app/(tabs)/_layout.tsx
app/(tabs)/index.tsx
app/orders/[id].tsx
app/+not-found.tsx
components/
features/
lib/
```

## 4. Navigation
```tsx
// app/_layout.tsx
import { Stack } from "expo-router";
export default function Layout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="orders/[id]" options={{ title: "Order" }} />
    </Stack>
  );
}
```
```tsx
import { Link, useLocalSearchParams, useRouter } from "expo-router";
const { id } = useLocalSearchParams<{ id: string }>();
const router = useRouter();
router.push(`/orders/${id}`);
```
- Validate route params; deep links are user input.
- Protect screens in the layout based on session state.

## 5. UI
```tsx
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

export function OrderList({ orders, onOpen, refreshing, onRefresh }) {
  return (
    <FlatList
      data={orders}
      keyExtractor={(item) => item.id}
      refreshing={refreshing}
      onRefresh={onRefresh}
      contentContainerStyle={styles.content}
      ListEmptyComponent={<Text style={styles.muted}>No orders yet</Text>}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" onPress={() => onOpen(item.id)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <Text style={styles.title}>{item.name}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  row: { minHeight: 48, padding: 16, borderRadius: 12, backgroundColor: "#fff" },
  pressed: { opacity: 0.7 },
  title: { fontSize: 16, color: "#0f172a" },
  muted: { textAlign: "center", color: "#64748b" },
});
```
- Flexbox defaults to column. No CSS cascade.
- `react-native-safe-area-context` for insets; `KeyboardAvoidingView` or a keyboard controller library for forms.
- Long lists: `FlatList` or FlashList, never `ScrollView` with `map`.
- Images: `expo-image` for caching.
- Animation and gestures: Reanimated and Gesture Handler.
- Dark mode: `useColorScheme`.

## 6. Data and Storage
- TanStack Query for server state; wire `focusManager` to `AppState`.
- SecureStore for secrets, AsyncStorage or MMKV for preferences, `expo-sqlite` for records.
- In SDK 58 `File.write()` in `expo-file-system` is async; await it.

## 7. Native Features
```tsx
import * as ImagePicker from "expo-image-picker";
async function pickPhoto() {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
  if (!result.canceled) return result.assets[0].uri;
}
```
- System pickers usually need no permission.
- Configure permissions and usage text through config plugins in `app.json`; see ANDROID PERMISSIONS.
- Custom native code: Expo Modules API (`npx create-expo-module@latest --local`).

## 8. App Config
```json
{
  "expo": {
    "name": "Shop",
    "slug": "shop",
    "version": "1.0.0",
    "scheme": "shop",
    "android": { "package": "com.example.shop", "versionCode": 1 },
    "plugins": ["expo-router", "expo-secure-store"]
  }
}
```
The package name is permanent once published.

## 9. Cloud Builds
```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build -p android --profile preview
```
```json
{ "build": {
  "preview": { "distribution": "internal", "android": { "buildType": "apk" } },
  "production": { "autoIncrement": true }
} }
```
- Free tiers have limits; check current quotas.
- Over-the-air updates (`eas update`) change JavaScript only, never native code, and must follow store policy.

## 10. Upgrading
1. Branch.
2. `npx expo install expo@^58.0.0 --fix`
3. `npx expo-doctor@latest`
4. New development build.
5. Test an Android release build: R8 shrinking is on by default in 58 and can strip classes loaded by name.

## 11. Verification Checklist
- [ ] `npx tsc --noEmit` and `expo-doctor` pass.
- [ ] Release build tested on a device.
- [ ] Back gesture, keyboard, rotation, offline.
- [ ] Permission denial handled.
- [ ] TalkBack reads controls.

## Gotchas
- **"Text strings must be rendered within a Text component":** `{count && ...}` → boolean condition.
- **Works in Expo Go, crashes in build:** missing config plugin or env variable.
- **localhost fails on device:** use the machine's reachable address or a hosted API.
- **Version mismatch errors:** installed with plain npm → `npx expo install --fix`.
- **Re-rendering list:** unstable keys or heavy `renderItem`.
