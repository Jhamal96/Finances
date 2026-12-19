#!/bin/sh
set -eu
cd "$(dirname "$0")"
icons=Assets.xcassets/AppIcon.appiconset
mkdir -p "$icons"
sips -z 1024 1024 ../../public/icon-512.png --out "$icons/Finance.png"
printf '%s\n' '{"images":[{"filename":"Finance.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}' > "$icons/Contents.json"
xcodegen generate
