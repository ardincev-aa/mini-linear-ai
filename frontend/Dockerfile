# Stage 1: сборка статического бандла Vite (TypeScript + Tailwind включаются в npm run build)
FROM node:22-alpine AS builder

WORKDIR /app

# Отдельный слой зависимостей: package-файлы меняются редко, кэшируется между сборками.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Пустой базовый URL => запросы идут на тот же origin и попадают в nginx-прокси /api/.
ENV VITE_API_BASE_URL=""
RUN npm run build

# Stage 2: раздача статики через nginx (inline-конфиг, без отдельного файла)
FROM nginx:alpine

COPY --from=builder /app/dist /app/dist

RUN printf '%s\n' \
        'server {' \
        '    listen 80;' \
        '    server_name _;' \
        '' \
        '    root /app/dist;' \
        '    index index.html;' \
        '' \
        '    # Проксирование API на backend-сервис docker compose.' \
        '    location /api/ {' \
        '        proxy_pass http://backend:8000;' \
        '        proxy_set_header Host $host;' \
        '        proxy_set_header X-Real-IP $remote_addr;' \
        '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;' \
        '        proxy_set_header X-Forwarded-Proto $scheme;' \
        '    }' \
        '' \
        '    # SPA-fallback: любой маршрут отдаём index.html.' \
        '    location / {' \
        '        try_files $uri $uri/ /index.html;' \
        '    }' \
        '}' \
        > /etc/nginx/conf.d/default.conf

EXPOSE 80