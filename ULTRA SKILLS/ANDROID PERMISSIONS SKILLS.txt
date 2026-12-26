# ANDROID PERMISSIONS SKILLS
Checked: 2026-12-26. Android and Play policy change often; verify dates in Play Console Help.

## Purpose
Request the least access, at the right moment, with a clear reason, and keep the app useful when the answer is no. A verified result has no unused permissions and every denial path works.

## Scope & Triggers
- **Use when:** camera, photos, location, notifications, contacts, microphone, files, Bluetooth, alarms, background work, manifest review.
- **Do NOT use when:** web-only browser prompts in a site with no Android package (still follow the timing rules in section 3).

## 1. Non-Negotiable Guardrails
- Prefer a system picker or intent over a permission.
- Never request permissions on first launch "just in case".
- Never block the whole app because an optional permission was denied.
- Check the status before every protected use; users can revoke at any time.
- Never fake a system dialog or pressure the user.
- Remove permissions that libraries add but the app does not use.

## 2. Choose the Smallest Option
| Need | First choice | Permission only if |
|---|---|---|
| pick photos or video | Android Photo Picker | gallery management is the core feature (restricted by Play) |
| take a photo | camera intent | in-app viewfinder → `CAMERA` |
| pick a contact | Contact Picker / Sharesheet | full contacts is core (declaration needed) |
| save a document | Storage Access Framework / MediaStore | `MANAGE_EXTERNAL_STORAGE` is heavily restricted |
| nearby content | `ACCESS_COARSE_LOCATION` | precise is truly needed → `ACCESS_FINE_LOCATION` |
| one-time precise location | location button (Android 17+) | persistent fine location for navigation, fitness |
| reminders | inexact alarms / WorkManager | alarm clock or calendar core → exact alarm |
| scan a code | code scanner service | custom camera scanner |

## 3. The Request Flow
1. User taps the feature.
2. Check: already granted → proceed.
3. If a rationale is appropriate, show one short screen: what, why, and what happens if declined.
4. Launch the system request.
5. Granted → continue the original action.
6. Denied → show the fallback in place.
7. Permanently denied → explain and offer a button to app settings. Never loop requests.

## 4. Manifest
```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />

    <!-- remove a permission added by a library -->
    <uses-permission android:name="android.permission.READ_PHONE_STATE" tools:node="remove" />
</manifest>
```
- `required="false"` keeps the app visible on devices without the hardware.
- Inspect the merged manifest in the build output.

## 5. Kotlin
```kotlin
private val cameraPermission =
    registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) openCamera() else showCameraFallback()
    }

fun onScanClicked() {
    when {
        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) ==
            PackageManager.PERMISSION_GRANTED -> openCamera()
        shouldShowRequestPermissionRationale(Manifest.permission.CAMERA) ->
            showRationale { cameraPermission.launch(Manifest.permission.CAMERA) }
        else -> cameraPermission.launch(Manifest.permission.CAMERA)
    }
}

fun openAppSettings() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.fromParts("package", packageName, null)))
}
```
Photo picker (no permission):
```kotlin
private val pickImage = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
    uri?.let(::useImage)
}
pickImage.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
```

## 6. Behavior by Android Version
| Version | Change |
|---|---|
| 10 (29) | scoped storage; background location is separate |
| 11 (30) | "only this time"; repeated denial stops prompts; unused apps lose permissions |
| 12 (31) | approximate vs precise choice; new Bluetooth permissions; exact alarm access |
| 13 (33) | `POST_NOTIFICATIONS`; split media permissions; nearby Wi-Fi |
| 14 (34) | selected photos access; foreground service types required |
| 17 (37) | contact picker and location button rules |

## 7. Notifications
- Ask after the user shows interest (order placed, reminder set), never at launch.
- Create channels before posting; users control each channel.
- The app works fully without notifications.

## 8. Location
- Request foreground first. Background location is a separate step, rarely justified, and needs a Play declaration and prominent disclosure.
- Accept approximate and degrade gracefully.
- Stop updates when the screen is gone.

## 9. Play Policy Dates (verify)
- Apps targeting API 37+ may request `READ_CONTACTS` only when the Contact Picker or Sharesheet cannot support the core feature; compliance date 2027-01-27.
- Same date: one-time precise location should use the location button with the `onlyForLocationButton` flag; precise location needs a declaration.
- Extensions may be offered in Play Console.
- SMS, call log, all-files access, accessibility service, package visibility and install-packages permissions are restricted.

## 10. Prominent Disclosure
Required when collecting personal or sensitive data in ways a user would not expect: an in-app screen before the request that names the data, the purpose and sharing, with explicit accept and decline. A privacy policy link alone is not enough.

## 11. Testing
```sh
adb shell pm grant com.example.shop android.permission.CAMERA
adb shell pm revoke com.example.shop android.permission.CAMERA
adb shell pm reset-permissions
```
(Needs a computer or wireless debugging.) Also test by hand in Settings.

## 12. Verification Checklist
- [ ] Every declared permission maps to a visible feature.
- [ ] Grant, deny, deny twice, revoke while running all work.
- [ ] Tested on an old and a new Android version.
- [ ] Data safety form and privacy policy match actual access.

## Gotchas
- **Dialog never appears:** permanently denied, or not declared in the manifest.
- **Notifications silent on 13+:** never requested.
- **Crash after process restart:** register result launchers unconditionally at creation.
- **SDK adds tracking permissions:** review the merged manifest after adding libraries.
- **Declaring CAMERA but using only the camera intent:** the intent then requires the grant → remove the declaration.
