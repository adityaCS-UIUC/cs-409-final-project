# build from the repo root: docker build -f apps/api/Dockerfile -t bannerly-api .
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/banner/package.json packages/banner/
COPY apps/api/package.json apps/api/
RUN npm ci --workspace apps/api --include-workspace-root
COPY packages/banner packages/banner
COPY apps/api apps/api
RUN npm run db:generate -w apps/api
ENV NODE_ENV=production PORT=4000
EXPOSE 4000
CMD ["sh", "-c", "npm run db:deploy -w apps/api && npm run start -w apps/api"]
