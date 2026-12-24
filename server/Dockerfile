# docker build -f server/Dockerfile . at the top of the repository. Scope whole: the program, the front end that it serves, `move`,
# and `stand`, which pretends to be the world around a copy.
FROM docker.io/library/debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979 AS blood
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates clang-19 curl git libc6-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
ENV BLOOD_CC=clang-19 BLOOD_VERSION=0.0.22 BLOOD_SHA256=f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b
RUN curl -fsSL --retry 5 --retry-all-errors -o /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/blood-$BLOOD_VERSION-linux-x86_64.tar.gz" \
    && echo "$BLOOD_SHA256  /tmp/blood.tar.gz" | sha256sum -c - \
    && mkdir /opt/blood \
    && tar -xzf /tmp/blood.tar.gz -C /opt/blood \
    && rm /tmp/blood.tar.gz
ENV PATH=/opt/blood:$PATH
WORKDIR /src
COPY workspace.blood package.lock ./
COPY server server
COPY move move
COPY stand stand
RUN blood pkg fetch && blood build --dev scope.main -o /tmp/scope \
    && mkdir /out && /tmp/scope types > /out/scope.ts

FROM blood AS build
RUN blood build scope.main --symbols -o /out/scope && blood build moving.main --symbols -o /out/move && blood build stand.main --symbols -o /out/stand

FROM docker.io/library/node:26.12.1-trixie-slim@sha256:94816674c62774da0d099a947bf4613b9e1972a2733abd0d0cd80e795f8411d0 AS front
COPY --from=docker.io/oven/bun:1.4.4@sha256:1d22548f177f4ff38e0c15baa3c2c46c6c2060ba2d1bc573bb4720b407548f1d /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /src/front
COPY front .
RUN bun install --frozen-lockfile
COPY server/client /src/server/client
COPY --from=blood /out/scope.ts /src/server/client/scope.ts
RUN bun run build

# It has OpenSSL 3 and the certificates of the world, and nothing else that could be run.
FROM gcr.io/distroless/base-debian13:nonroot@sha256:90ec1ffea069bc956aefca8e868eaf22db7126950e25fc63913c07a5c518ec75
COPY --from=build /out/scope /out/move /out/stand /usr/local/bin/
COPY stand/world.json /srv/world.json
COPY --from=front /src/front/build /srv/front
ARG SCOPE_REVISION=
ENV SCOPE_LISTEN=0.0.0.0:8791 SCOPE_FRONT=/srv/front SCOPE_REVISION=$SCOPE_REVISION
USER 65532
EXPOSE 8791
ENTRYPOINT ["/usr/local/bin/scope"]
CMD ["serve"]
