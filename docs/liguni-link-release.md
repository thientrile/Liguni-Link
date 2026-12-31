# Release Liguni Link Pro

**Release Liguni Link Pro** on `thientrile/Liguni-Link:main` builds Windows Full
KVM installers, Linux Full KVM packages and the full Android phone APK. It
uploads builds from the same commit to a draft GitHub prerelease tagged
`vX.Y.Z-fullkvm`.

## First release

Set the repository's `ANDROID_KEYSTORE` Actions secret to the base64-encoded
keystore. Gradle expects the `androiddebugkey` alias with the standard Android
debug keystore passwords. Keep an encrypted backup in the private signing
repository and use the same key on every release. An in-place update of an
existing APK requires a compatible signing key.

Merge a version bump into `main` to start **Release Liguni Link Pro**
automatically. The workflow reads the version from `windows/package.json` and
checks that Linux and Android use the same version. It skips an already
published version. The workflow queues releases when version bumps land close
together. You can also start it manually from `main`.

After the Windows, Linux (including Arch), and Android jobs succeed, the workflow
publishes the prerelease. A failed build leaves the release as a draft. To retry
that draft, rerun the failed workflow from the same commit.

## Switch devices

- **Windows** — close the old app and run the matching `Liguni-Link-FullKVM-Setup`
  EXE. The installer is unsigned.
- **Linux** — install the matching `Liguni-Link-FullKVM` DEB or replace the AppImage.
  If you installed via an upstream package repository, it can still offer
  upstream updates.
- **Android** — install the `Liguni-Link-*-full.apk`. Android requires a compatible
  signing certificate and version code to update in place. If the key changed,
  back up what you can before removing the old app, then install and pair again.

Release downloads use Liguni Link filenames. The workflow also uploads the
same signed phone APK under its previous TwinDesk filename so older Android
versions on the Liguni Link update channel can update in place. See the
[installation guide](guide/getting-started.md).
