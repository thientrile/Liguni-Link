# Your own relay

TwinDesk connects devices on the same network, over a USB cable, over Bluetooth, or through Tailscale. **Your own relay** adds one more way: a phone away from your computer's network connects through a small server that you run yourself. It is off until you add one, and nothing is sent anywhere before that.

## What the relay sees

- The relay only joins two connections and copies bytes between them.
- The session inside is TwinDesk's usual one: TLS with your computer's pinned certificate and the pairing's token. The relay can't read it or change it.
- The relay can't tell which devices are talking. The computer is known to it only by an id derived from the certificate.
- It keeps nothing on disk.

## Set up the computer and relay

1. On the computer, open **General › Your own relay**, enter the relay DNS name and port
   (for example `relay.example.com:47100`), enter a new computer key generated with
   `openssl rand -hex 32`, and save. Copy the **Relay computer ID** shown under the address.
   The app can show the ID before the relay is reachable.
2. On a separate machine the computer and phone can reach, install a TLS certificate and
   private key for that DNS name. Use a certificate chain trusted by both clients. Set the
   following environment variables in the relay service, with access restricted to the
   service account.

   | Variable | Value |
   | --- | --- |
   | `RELAY_TLS_CERT` | Path to the PEM full chain |
   | `RELAY_TLS_KEY` | Path to the PEM private key |
   | `RELAY_KEY` | A fresh join key from another `openssl rand -hex 32` |
   | `RELAY_HOST_KEYS` | JSON object mapping each Relay computer ID to its own computer key |
   | `RELAY_HOST` | Listen address, defaults to `0.0.0.0` |
   | `RELAY_PORT` | Listen port, defaults to `47100` |

3. Start the service with `node relay/twindesk-relay.js` (Node 16 or later). Restart it when
   the certificate files are renewed. Check that the desktop reports **Connected to the relay**.
4. Connect Android to the computer once over the local network so it learns the relay address
   and join key. Verify that the phone can connect from outside that network.

The relay verifies each computer registration against its own key. The desktop sends only the
join key to the paired phone. Both clients verify the relay certificate before sending credentials.

## Upgrade an existing installation

Upgrade the relay, desktop and Android together. The new relay uses TLS and the old relay
protocol is incompatible. Replace the old shared key with new computer and join keys.
Once the desktop shows the relay as connected, reconnect Android locally to refresh its
relay settings. Existing pairings can be reused.

For a fork, run its build workflows against the commit containing the fix. Download the desktop
build for your OS and the corresponding Android or Android TV APK. Android updates require the
same application ID and signing key as the installed build. For GitHub Actions, use the fork's
existing `ANDROID_KEYSTORE` configuration if it signed the prior APK. A runner's debug key is
suitable for a fresh test installation. Keep the installed app and its data until the signing
identity is verified.

## Cost

While an address is set, the computer keeps one idle connection to the relay and sends a ping each minute. The phone does nothing until it needs the relay. Without an address, nothing runs.
