#!/data/data/com.termux/files/usr/bin/bash
# Put in ~/.termux/boot/ (needs the Termux:Boot app).
export PATH=/data/data/com.termux/files/usr/bin:$PATH
export HOME=/data/data/com.termux/files/home
termux-wake-lock
sleep 12
sshd
pm2 resurrect
