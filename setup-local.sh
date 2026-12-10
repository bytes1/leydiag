#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf 'Setup failed: %s\n' "$1" >&2
  exit 1
}

[[ $(uname -s) == Linux ]] || fail 'Run this script in Ubuntu on WSL 2 or on Linux.'
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
project_dir=$(pwd -P)

release=b12977
runtime="llama-$release"
runner="$runtime/llama-server"
model=LeyDiag-BS6-Q4_K_M.gguf
model_revision=daf292b465deded3d13127ced376fe57fd4b3e79
model_sha=d93df0eddeae3b2708bababa65821f8ddf58b95b2856b7a459b9883a290ec1a0

case $(uname -m) in
  x86_64)
    arch=x64
    archive_sha=59087e9af2e630a53bc41949c297b69a34d8c2b5aa6b60e1aa1fe11804d0a76b
    ;;
  aarch64|arm64)
    arch=arm64
    archive_sha=529eec8ca95e3efda5bfe0adc5d9b14ea034dfeb43d6916028f75e74aa071b8d
    ;;
  *) fail 'The bundled CPU packages support x86-64 and ARM64 Linux.' ;;
esac
archive="$runtime-bin-ubuntu-$arch.tar.gz"

packages=()
for program in python3 curl tar; do
  command -v "$program" >/dev/null || packages+=("$program")
done
[[ -s /etc/ssl/certs/ca-certificates.crt ]] || packages+=(ca-certificates)
if ! command -v sha256sum >/dev/null; then
  packages+=(coreutils)
fi

if (( ${#packages[@]} )); then
  command -v apt-get >/dev/null || fail "Install these prerequisites with your package manager and rerun: ${packages[*]}"
  apt=(apt-get)
  if (( EUID != 0 )); then
    command -v sudo >/dev/null || fail "Install these prerequisites as an administrator and rerun: ${packages[*]}"
    apt=(sudo apt-get)
  fi
  printf 'Installing missing packages: %s\n' "${packages[*]}"
  "${apt[@]}" update
  "${apt[@]}" install -y --no-install-recommends "${packages[@]}"
fi
python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' || fail 'Python 3.10 or newer is required.'

matches_sha256() {
  printf '%s  %s\n' "$2" "$1" | sha256sum --check --status
}

download() {
  printf 'Downloading %s\n' "${2##*/}"
  curl --fail --location --show-error --progress-bar --retry 3 --connect-timeout 15 \
    --proto '=https' --proto-redir '=https' --output "$2" "$1"
  matches_sha256 "$2" "$3" || fail "Checksum mismatch for ${2##*/}. Rerun setup to download it again."
}

check_runner() {
  local version
  [[ -x $1 ]] || fail "Could not find an executable at $1."
  version=$("$1" --version 2>&1) || fail "Could not run $1: $version"
  [[ $version == *"(build ${release#b},"* ]] || fail "$1 is not build $release. Move the existing runtime folder aside and rerun."
}

if [[ -e $model || -L $model ]]; then
  [[ -f $model ]] && matches_sha256 "$model" "$model_sha" \
    || fail "$model does not match the published model. Move it aside and rerun."
  printf 'Verified existing %s\n' "$model"
fi

if [[ ! -f $model || ! -d $runtime ]]; then
  staging=$(mktemp -d -- "$project_dir/.leydiag-setup.XXXXXXXX")
  trap 'case "$staging" in "$project_dir"/.leydiag-setup.*) rm -rf -- "$staging" ;; esac' EXIT
fi

if [[ -d $runtime ]]; then
  check_runner "./$runner"
  printf 'Using existing %s\n' "$runner"
else
  if [[ -f $archive ]] && matches_sha256 "$archive" "$archive_sha"; then
    archive_path=$archive
    printf 'Verified existing %s\n' "$archive"
  else
    archive_path="$staging/$archive"
    download "https://github.com/ggml-org/llama.cpp/releases/download/$release/$archive" "$archive_path" "$archive_sha"
  fi
  tar -xzf "$archive_path" --no-same-owner -C "$staging"
  check_runner "$staging/$runner"
  mv -nT -- "$staging/$runtime" "$runtime"
  check_runner "./$runner"
fi

if [[ ! -f $model ]]; then
  download "https://huggingface.co/SGIHACK/LeyDiag-BS6/resolve/$model_revision/$model" "$staging/$model" "$model_sha"
  mv -nT -- "$staging/$model" "$model"
  if [[ -e "$staging/$model" ]]; then
    matches_sha256 "$model" "$model_sha" || fail "$model appeared during setup and failed checksum verification."
  fi
fi

printf '\nSetup complete. From %s, start the model in one terminal:\n' "$project_dir"
printf '  ./%s -m %s --host 127.0.0.1 --port 8081 -c 2048 -ngl 0\n' "$runner" "$model"
printf 'In a second terminal, run:\n  python3 web_app.py\nOpen http://localhost:8000 in your browser.\n'
