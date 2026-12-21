#!/usr/bin/env bash
# Проверка APK на эмуляторе Android: ставим, запускаем и ждём экран входа.
# Запускается из .github/workflows/android-apk.yml внутри android-emulator-runner.
# Использование: apk-smoke-test.sh <путь к APK> <папка для скриншота и логов>
set -uo pipefail

APK="$1"
OUT="${2:-smoke}"
PKG="kz.restart.app"
mkdir -p "$OUT"

adb install -r -g "$APK" || { echo "::error title=APK не установился::adb install завершился с ошибкой"; exit 1; }
adb logcat -c || true
adb shell am start -W -n "$PKG/.MainActivity"

# Экран входа отрисовывает WebView; его текст виден через дерево доступности.
found=""
for i in $(seq 1 40); do
  sleep 3
  if ! dump=$(adb shell uiautomator dump /sdcard/ui.xml 2>&1); then
    echo "[$i] uiautomator: $dump"
    continue
  fi
  adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1 || continue
  echo "[$i] $(grep -o '<node ' "$OUT/ui.xml" | wc -l) элементов на экране"
  # подпись поля «Телефон нөмірі» есть только на экране входа (кнопка «Жалғастыру» в дереве — заглавными из-за CSS)
  if grep -q "Телефон нөмірі" "$OUT/ui.xml"; then
    found=1
    break
  fi
done

adb exec-out screencap -p > "$OUT/screen.png" || true
adb logcat -d > "$OUT/logcat.txt" 2>&1 || true

# Ошибки из консоли WebView — подсказка, если что-то сломалось
grep -E "Capacitor/Console.*(Error|error)|chromium.*Uncaught" "$OUT/logcat.txt" | head -5 | while read -r line; do
  echo "::warning title=Ошибка в консоли приложения::${line:0:300}"
done

if ! adb shell pidof "$PKG" >/dev/null; then
  echo "::error title=Приложение закрылось после запуска::$(grep -A3 'FATAL EXCEPTION' "$OUT/logcat.txt" | head -4 | tr '\n' ' ' | cut -c1-400)"
  exit 1
fi

if [ -z "$found" ]; then
  echo "::group::Диагностика"
  adb shell dumpsys webviewupdate | grep -E "Current WebView package|versionName" | head -5
  echo "--- элементы экрана (class | text | content-desc)"
  grep -oE '<node [^>]*' "$OUT/ui.xml" 2>/dev/null |
    sed -E 's/.*text="([^"]*)".*class="([^"]*)".*content-desc="([^"]*)".*/\2 | \1 | \3/' | head -60
  echo "--- logcat приложения"
  grep -E "Capacitor|chromium|cr_|WebView|AndroidRuntime|$PKG" "$OUT/logcat.txt" | tail -80 | cut -c1-400
  echo "--- скриншот (PNG, base64)"
  echo "SCREENSHOT-BEGIN"
  base64 -w 120 "$OUT/screen.png"
  echo "SCREENSHOT-END"
  echo "::endgroup::"
  echo "::error title=Экран входа не появился за 2 минуты::Подробности в группе «Диагностика» в логе шага"
  exit 1
fi

texts=$(grep -oE '(text|content-desc)="[^"]+"' "$OUT/ui.xml" | sed -E 's/^[a-z-]+="//; s/"$//' | awk '!seen[$0]++' | paste -sd '|' - | cut -c1-300)
echo "::notice title=Приложение запустилось и открыло экран входа::$texts"
