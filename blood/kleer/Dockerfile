FROM docker.io/library/debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979 AS build
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates clang-19 curl git libc6-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
ENV BLOOD_CC=clang-19 BLOOD_VERSION=0.0.20 BLOOD_SHA256=84c56ebaf9043debfb346ecb1e1463bfe58f95ad533884f2b26b890d7d7d91c7
RUN curl -fsSL -o /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/blood-$BLOOD_VERSION-linux-x86_64.tar.gz" \
    && echo "$BLOOD_SHA256  /tmp/blood.tar.gz" | sha256sum -c - \
    && mkdir /opt/blood \
    && tar -xzf /tmp/blood.tar.gz -C /opt/blood \
    && rm /tmp/blood.tar.gz
ENV PATH=/opt/blood:$PATH
# An incremental build can link old code while its tests pass.
ENV BLOOD_QUERY_V2_COLD=1
WORKDIR /src
COPY blood/kleer/*.blood blood/kleer/package.lock ./
COPY blood/kleer/fixtures ./fixtures
RUN blood pkg fetch && blood check && blood lint && blood test && blood build -o /out/kleer

FROM gcr.io/distroless/base-debian13:nonroot@sha256:90ec1ffea069bc956aefca8e868eaf22db7126950e25fc63913c07a5c518ec75
COPY --from=build /out/kleer /usr/local/bin/kleer
ENTRYPOINT ["/usr/local/bin/kleer"]
