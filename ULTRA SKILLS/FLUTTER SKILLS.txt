# FLUTTER SKILLS
Checked: 2026-12-26. Flutter 3.50 / Dart 3.14 are recent stable releases; Material and Cupertino are moving to separate packages. Verify with the project's `pubspec.yaml`.

## Purpose
Build well-structured Flutter apps and compile them in the cloud from a phone. A verified result passes analyze and tests in CI and produces a signed artifact.

## Scope & Triggers
- **Use when:** Dart, Flutter widgets, navigation, state, cloud APK/AAB builds.
- **Do NOT use when:** web app wrapping (CAPACITOR), React based mobile (REACT NATIVE).

## 1. Non-Negotiable Guardrails
- The Flutter SDK does not run normally on Acode's Alpine (musl). Edit on the phone, build in GitHub Actions or Codemagic. Say so before starting.
- No secrets in Dart code or `--dart-define`; both ship inside the app.
- Never commit keystores or `key.properties`.
- Check `context.mounted` after every `await` before using `context`.
- Dispose controllers, focus nodes and subscriptions.

## 2. Structure
```text
lib/main.dart
lib/app.dart                  theme, router
lib/features/orders/data/     api, models, repository
lib/features/orders/ui/       screens, widgets
lib/core/                     theme, errors, network
test/
```

## 3. pubspec
```yaml
name: shop_app
environment:
  sdk: ^3.14.0
dependencies:
  flutter:
    sdk: flutter
  material_ui: any
  go_router: any
  flutter_riverpod: any
  http: any
dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: any
flutter:
  uses-material-design: true
```
- Replace `any` with the versions resolved by the first CI run and commit `pubspec.lock`.
- On 3.50+ import `package:material_ui/material_ui.dart`; older projects import `package:flutter/material.dart`. Migrate with `dart fix --apply --code=migrate_design_widgets`.

## 4. App, Theme and Router
```dart
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() => runApp(const ProviderScope(child: ShopApp()));

final router = GoRouter(routes: [
  GoRoute(path: '/', builder: (context, state) => const HomeScreen(), routes: [
    GoRoute(path: 'orders/:id', builder: (context, state) => OrderScreen(id: state.pathParameters['id']!)),
  ]),
]);

class ShopApp extends StatelessWidget {
  const ShopApp({super.key});
  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      routerConfig: router,
      theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF2563EB))),
      darkTheme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF2563EB), brightness: Brightness.dark)),
    );
  }
}
```

## 5. Widgets
- `const` constructors wherever possible.
- Extract widgets into classes, not helper methods, so rebuilds stay narrow.
- `StatelessWidget` by default; `StatefulWidget` for controllers and local interaction.
- Layout rule: constraints go down, sizes go up, parent sets position.
- `Expanded`/`Flexible` inside `Row`/`Column`; `ListView.builder` for long lists.
- `SafeArea` and `MediaQuery.viewInsetsOf(context)` for notches and keyboard.
- `LayoutBuilder` for tablet layouts.

## 6. State and Data
```dart
class Order {
  const Order({required this.id, required this.total});
  final String id;
  final int total; // centavos

  factory Order.fromJson(Map<String, dynamic> json) =>
      Order(id: json['id'] as String, total: json['total'] as int);
}

final ordersProvider = FutureProvider.autoDispose<List<Order>>((ref) {
  return ref.watch(orderRepositoryProvider).fetchAll();
});

class OrdersList extends ConsumerWidget {
  const OrdersList({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ref.watch(ordersProvider).when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Center(child: FilledButton(
        onPressed: () => ref.invalidate(ordersProvider),
        child: const Text('Retry'))),
      data: (orders) => orders.isEmpty
          ? const Center(child: Text('No orders yet'))
          : ListView.builder(
              itemCount: orders.length,
              itemBuilder: (context, i) => ListTile(title: Text(orders[i].id)),
            ),
    );
  }
}
```
- Add timeouts to requests; store tokens with `flutter_secure_storage`, preferences with `shared_preferences`, records with `drift` or `sqflite`.

## 7. Modern Dart
- Null safety: avoid `!`; use checks and patterns.
- Records `(int, String)`, sealed classes with exhaustive `switch`.
- `final` by default.

## 8. Cloud Build
```yaml
name: flutter-build
on:
  push:
    branches: [main]
  workflow_dispatch:
jobs:
  apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: "17" }
      - uses: subosito/flutter-action@v2
        with: { channel: stable, cache: true }
      - run: flutter pub get
      - run: flutter analyze
      - run: flutter test
      - run: flutter build apk --release
      - uses: actions/upload-artifact@v4
        with:
          name: app-release
          path: build/app/outputs/flutter-apk/app-release.apk
```
- If `android/` does not exist, generate it in CI with `flutter create --platforms=android .`, then commit it.
- Confirm the current major of each action and the required JDK before use.
- Release signing and versioning follow APK DEV SKILLS. A default release build is signed with debug keys until configured.

## 9. Testing and Performance
```dart
testWidgets('shows empty state', (tester) async {
  await tester.pumpWidget(const MaterialApp(home: Scaffold(body: Text('No orders yet'))));
  expect(find.text('No orders yet'), findsOneWidget);
});
```
- Profile in profile mode, never debug.
- Resize large images (`cacheWidth`); avoid heavy work in `build`; use `compute` or isolates.

## 10. Verification Checklist
- [ ] CI analyze, test and build are green.
- [ ] Loading, error, empty, data states.
- [ ] Back button, rotation and keyboard behave.
- [ ] Text scales without clipping; icons have tooltips or semantics labels.

## Gotchas
- **RenderFlex overflow:** wrap with `Expanded` or scroll.
- **Unbounded height:** `ListView` inside `Column` → `Expanded`.
- **Works in debug, no network in release:** add `INTERNET` permission to the main manifest.
- **`setState` after dispose:** check `mounted`.
- **Old tutorials:** `WillPopScope` → `PopScope`.
