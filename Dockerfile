FROM node:24-bookworm
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY prisma ./prisma
RUN npx prisma generate
COPY . .
RUN npm run build
CMD ["sh","-c","npm run init && npm start"]
