# docker build -f server/Dockerfile . at the top of the repository.
FROM docker.io/library/debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979 AS build
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates clang-19 curl git libc6-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
ENV BLOOD_CC=clang-19 BLOOD_VERSION=0.0.22 BLOOD_SHA256=f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b
RUN curl -fsSL -o /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/blood-$BLOOD_VERSION-linux-x86_64.tar.gz" \
    && echo "$BLOOD_SHA256  /tmp/blood.tar.gz" | sha256sum -c - \
    && mkdir /opt/blood \
    && tar -xzf /tmp/blood.tar.gz -C /opt/blood \
    && rm /tmp/blood.tar.gz
ENV PATH=/opt/blood:$PATH
WORKDIR /src
COPY . .
# The stand is there for the tests alone, so nothing of it is here.
RUN sed -i 's/members: .*/members: ["server"]/' workspace.blood && sed -i '/test_deps:/d' server/package.blood && blood pkg fetch && blood build scope.main --symbols -o /out/scope

# It has OpenSSL 3 and the certificates of the world, and nothing else that could be run.
FROM gcr.io/distroless/base-debian13:nonroot@sha256:90ec1ffea069bc956aefca8e868eaf22db7126950e25fc63913c07a5c518ec75
COPY --from=build /out/scope /usr/local/bin/scope
ENV SCOPE_LISTEN=0.0.0.0:8791
EXPOSE 8791
ENTRYPOINT ["/usr/local/bin/scope"]
CMD ["serve"]
