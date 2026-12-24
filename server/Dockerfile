# docker build -f server/Dockerfile . at the top of the repository.
FROM docker.io/library/debian:bookworm-slim@sha256:8fc23199a66929a35c183c2592c022cd5a99f07fd512fc0e1b9cee4b7329fe2c AS build
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates clang-16 curl git libc6-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
ENV BLOOD_CC=clang-16 BLOOD_VERSION=0.0.22 BLOOD_SHA256=f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b
RUN curl -fsSL -o /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/blood-$BLOOD_VERSION-linux-x86_64.tar.gz" \
    && echo "$BLOOD_SHA256  /tmp/blood.tar.gz" | sha256sum -c - \
    && mkdir /opt/blood \
    && tar -xzf /tmp/blood.tar.gz -C /opt/blood \
    && rm /tmp/blood.tar.gz
ENV PATH=/opt/blood:$PATH
WORKDIR /src
COPY . .
RUN sed -i 's/members: .*/members: ["server"]/' workspace.blood && blood pkg fetch && blood build scope.main --symbols -o /out/scope

# It has OpenSSL 3 and the certificates of the world, and nothing else that could be run.
FROM gcr.io/distroless/base-debian12:nonroot@sha256:7f0c72cd138b442ae0deeb69c08b1acf5525439ba251a49ad93c320a061567e5
COPY --from=build /out/scope /usr/local/bin/scope
ENV SCOPE_LISTEN=0.0.0.0:8791
EXPOSE 8791
ENTRYPOINT ["/usr/local/bin/scope"]
CMD ["serve"]
