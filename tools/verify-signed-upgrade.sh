#!/usr/bin/env bash
set -euo pipefail
# Disposable emulator only. Compare the actual signed prior release with
# the newly signed APK; do not generate or change signing keys.
package=io.github.c666249.studyhub
mkdir -p signed-upgrade-qa
prior=$(gh api "repos/$GH_REPO/contents/stable.json?ref=$CHANNEL_BRANCH" --jq .content | base64 --decode)
previous_code=$(jq -er .versionCode <<< "$prior")
url=$(jq -er .apkUrl <<< "$prior")
sha=$(jq -er .sha256 <<< "$prior")
[[ "$url" == "https://github.com/$GH_REPO/releases/download/"* && "$previous_code" -lt "$NEXT_CODE" ]]
jq -e --arg package "$package" --arg cert "$EXPECTED_CERT" '.packageName == $package and .certificateSha256 == $cert' <<< "$prior" >/dev/null
old="$RUNNER_TEMP/prior-studyhub.apk"
new="$RUNNER_TEMP/studyhub-release/$NEXT_ASSET"
curl --fail --location --retry 3 --max-time 120 "$url" -o "$old"
printf '%s  %s\n' "$sha" "$old" | sha256sum -c -
tools="$ANDROID_HOME/build-tools/35.0.0"
for apk in "$old" "$new"; do
  cert=$("$tools/apksigner" verify --print-certs -Werr "$apk" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
  [[ "$cert" == "$EXPECTED_CERT" ]]
done
adb wait-for-device
adb shell input keyevent 82
adb install "$old"
adb shell am start -W -n "$package/.MainActivity"
adb shell am force-stop "$package"
adb shell dumpsys package "$package" > signed-upgrade-qa/before.txt
uid_before=$(adb shell cmd package list packages -U "$package" | tr -d '\r' | sed -n 's/.* uid:\([0-9]*\)$/\1/p')
[[ -n "$uid_before" ]]
# Verify a synthetic private app-data marker in the disposable emulator.
# google_apis images permit adb root; no production app data is accessed.
adb root
adb wait-for-device
for _ in $(seq 1 30); do
  if [[ "$(adb shell id -u 2>/dev/null | tr -d '\r')" == "0" ]]; then break; fi
  sleep 1
done
[[ "$(adb shell id -u | tr -d '\r')" == "0" ]]
marker="/data/user/0/$package/studyhub-upgrade-qa.txt"
adb shell "printf 'synthetic-upgrade-marker-19' > '$marker'; chown $uid_before:$uid_before '$marker'"
adb install -r "$new"
adb shell dumpsys package "$package" > signed-upgrade-qa/after.txt
uid_after=$(adb shell cmd package list packages -U "$package" | tr -d '\r' | sed -n 's/.* uid:\([0-9]*\)$/\1/p')
[[ "$uid_after" == "$uid_before" ]]
grep -q "versionCode=$NEXT_CODE " signed-upgrade-qa/after.txt
[[ "$(adb shell cat "$marker" | tr -d '\r')" == "synthetic-upgrade-marker-19" ]]
adb shell am start -W -n "$package/.MainActivity" > signed-upgrade-qa/launch.txt
grep -q 'Status: ok' signed-upgrade-qa/launch.txt
printf 'PASS: prior versionCode %s -> %s; same certificate, app UID, synthetic private data, launch.\n' "$previous_code" "$NEXT_CODE" | tee signed-upgrade-qa/report.txt
