# 代付系统演示后台 · Docker 镜像
FROM node:20-alpine

# 时区设为上海，日志时间才对
ENV TZ=Asia/Shanghai
RUN apk add --no-cache tzdata && \
    cp /usr/share/zoneinfo/$TZ /etc/localtime && \
    echo $TZ > /etc/timezone

WORKDIR /app

# 先复制依赖清单（本项目零依赖，这步几乎瞬间完成）
COPY package.json ./

# 复制服务端和后台
COPY server ./server
COPY admin ./admin
COPY miniprogram/images ./miniprogram/images

# 创建必要目录
RUN mkdir -p server/data admin/uploads logs backups && \
    chown -R node:node /app

# 用非 root 运行
USER node

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/api/ping',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server/index.js"]
