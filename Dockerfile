FROM node:22-alpine AS web
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM golang:1.25-alpine AS api
WORKDIR /app
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -o /server .

FROM alpine:3.22
RUN apk add --no-cache ca-certificates
COPY --from=api /server /server
COPY --from=web /app/dist /public
ENV STATIC_DIR=/public
USER nobody
EXPOSE 8080
CMD ["/server"]
