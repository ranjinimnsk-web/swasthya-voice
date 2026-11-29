FROM node:22-alpine
WORKDIR /app
# Free built-in voice for computers without an Indian-language voice. The app still builds if this fails.
RUN apk add --no-cache espeak-ng || echo "espeak-ng not installed"
COPY package.json server.js ./
COPY public ./public
ENV HOST=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", "server.js"]
