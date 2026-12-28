#!/bin/sh
# Модель расшифровки голосовых заметок: TinyASR (https://github.com/dkaraush/tinyasr, GPL-3.0) со
# сверкой sha256. В репозитории её нет: образ скачивает её при сборке (Dockerfile), для разработки -
#
#   tools/speech.sh public/speech
#
# Файлы лежат в папке с версией. Новая версия - это VERSION и суммы здесь и SPEECH_VERSION в
# src/features/transcription/constants/speech-files.ts.
set -eu

VERSION=39021c5372df3d311c9968583c60331e03ab097b
dir="${1:?tools/speech.sh <папка>}/$(echo "$VERSION" | cut -c1-8)"
base="https://raw.githubusercontent.com/dkaraush/tinyasr/$VERSION"

mkdir -p "$dir"
cd "$dir"

# в alpine нет curl, в macOS - wget и sha256sum
fetch() {
  if command -v curl >/dev/null; then curl -fsSL -o "$1" "$2"; else wget -q -O "$1" "$2"; fi
}
# GitHub иногда отвечает 503: до пяти попыток, с растущей паузой
download() {
  for pause in 2 5 10 20; do
    fetch "$1" "$2" && return
    echo "не скачался $1, повтор через $pause с" >&2
    sleep "$pause"
  done
  fetch "$1" "$2"
}
check() {
  if command -v sha256sum >/dev/null; then sha256sum -c - >/dev/null 2>&1; else shasum -a 256 -c - >/dev/null 2>&1; fi
}

while read -r sum path; do
  file="$(basename "$path")"
  echo "$sum  $file" | check && continue
  echo "скачиваю $file"
  download "$file" "$base/$path"
  echo "$sum  $file" | check || { echo "не сошлась контрольная сумма: $file" >&2; rm -f "$file"; exit 1; }
done <<'FILES'
feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7 web/tinyasr.wasm
02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d web/tinyasr-relaxed.wasm
5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53 models/en-ru-uk.tzf.gz
4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13 models/silero_vad.onnx.gz
e8b35212b43fd673de7fd86ced813fe44a2b126132a52b1c394d227e04917f4c models/tinypar.tpar.gz
3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986 LICENSE
FILES
