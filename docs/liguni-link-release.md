# Release Liguni Link

**Release Liguni Link** on `thientrile/TwinDesk:main` builds Windows installers
and portable EXEs, Linux DEBs and AppImages, and Android standard, full and TV
APKs. It uploads builds from the same commit to a draft on GitHub Releases.

## First release

Set the repository's `ANDROID_KEYSTORE` Actions secret to the base64-encoded
keystore. Gradle expects the `androiddebugkey` alias with the standard Android
debug keystore passwords. Store a private backup and use the same key on every
release. An in-place update of an existing APK requires a compatible signing key.

Run **Release Liguni Link** from `main`. The tag comes from the version in the
source. Wait for all platform jobs, then review and publish the draft in GitHub
Releases. To retry an existing draft, rerun the workflow from the same commit.

## Switch devices

- **Windows** — close the old app and run the matching `TwinDesk-Setup` EXE.
  The installer is unsigned. For the portable version, keep its existing data
  directory alongside the new EXE.
- **Linux** — install the matching DEB or replace the AppImage. If you installed
  via an upstream package repository, it can still offer upstream updates.
- **Android** — use the standard APK. Android requires a compatible signing
  certificate and version code to update in place. If the key changed, back up
  what you can before removing the old app, then install and pair again.

Asset filenames retain `TwinDesk-*` because the updater uses them to select
downloads. After the first manual installation, Windows, Linux and Android
check the fork for in-app updates.
