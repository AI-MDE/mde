ffmpeg -i %1.mp4 -vf "fps=10,scale=1000:-1:flags=lanczos" -loop 0 -an %1.webp
