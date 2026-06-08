FROM golang:1.25.6-alpine AS builder

WORKDIR /src/backend

COPY go.mod go.sum ./
RUN go mod download

COPY . ./
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o /out/server ./main

FROM alpine:3.20

RUN apk add --no-cache ca-certificates

WORKDIR /app

COPY --from=builder /out/server /app/server

EXPOSE 8080

CMD ["/app/server"]