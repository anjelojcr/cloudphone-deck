#!/usr/bin/env bash
# Builds the official Microsoft WSL2 Linux Kernel with Android BinderFS + Docker networking
# built-in so Redroid containers run natively inside WSL2 on Windows 11.
set -euo pipefail

OUT_DIR="${1:-/mnt/c/WSL/kernel}"
VER="${WSL_KERNEL_TAG:-linux-msft-wsl-6.18.64.1}"
SRC_DIR="WSL2-Linux-Kernel-${VER}"

mkdir -p /root/wsl-build
cd /root/wsl-build

if [ ! -d "$SRC_DIR" ]; then
  echo "==> Downloading official Microsoft WSL2 kernel ${VER}..."
  curl -L -f -o kernel.tar.gz "https://github.com/microsoft/WSL2-Linux-Kernel/archive/refs/tags/${VER}.tar.gz"
  tar -xzf kernel.tar.gz
  rm -f kernel.tar.gz
fi

cd "$SRC_DIR"
cp Microsoft/config-wsl .config

# Build Docker networking / netfilter / bridge / overlay features built-in (=y)
sed -i -E 's/^(CONFIG_(BRIDGE|VETH|TUN|DUMMY|MACVLAN|IPVLAN|OVERLAY_FS|FUSE_FS|NF_|NETFILTER|IP_NF_|IP6_NF_|NFT_|CLS_|NET_SCH_|NET_CLS_|NET_ACT_|CGROUP_)[A-Z0-9_]*)=m$/\1=y/' .config

./scripts/config --enable CONFIG_ANDROID_BINDER_IPC
./scripts/config --enable CONFIG_ANDROID_BINDERFS
./scripts/config --set-str CONFIG_ANDROID_BINDER_DEVICES "binder,hwbinder,vndbinder"
./scripts/config --enable CONFIG_PSI
./scripts/config --enable CONFIG_DMABUF_HEAPS
./scripts/config --enable CONFIG_DMABUF_HEAPS_SYSTEM
./scripts/config --enable CONFIG_BRIDGE
./scripts/config --enable CONFIG_BRIDGE_NETFILTER
./scripts/config --enable CONFIG_VETH
./scripts/config --enable CONFIG_OVERLAY_FS
./scripts/config --enable CONFIG_FUSE_FS
./scripts/config --enable CONFIG_IP_NF_IPTABLES
./scripts/config --enable CONFIG_IP_NF_FILTER
./scripts/config --enable CONFIG_IP_NF_NAT
./scripts/config --enable CONFIG_IP_NF_TARGET_MASQUERADE
./scripts/config --enable CONFIG_NETFILTER_XT_MATCH_ADDRTYPE
./scripts/config --enable CONFIG_NETFILTER_XT_MATCH_CONNTRACK
./scripts/config --enable CONFIG_NETFILTER_XT_TARGET_MASQUERADE
./scripts/config --disable CONFIG_DEBUG_INFO_BTF
./scripts/config --disable CONFIG_DEBUG_INFO
make olddefconfig

echo "==> Compiling bzImage + modules with $(nproc) threads..."
make -j"$(nproc)" bzImage modules
make modules_install

mkdir -p "$OUT_DIR"
cp arch/x86/boot/bzImage "${OUT_DIR}/bzImage-redroid"
ls -lh "${OUT_DIR}/bzImage-redroid"
rm -rf /root/wsl-build
echo "Done! Point your Windows %USERPROFILE%\\.wslconfig kernel= to ${OUT_DIR}/bzImage-redroid"
