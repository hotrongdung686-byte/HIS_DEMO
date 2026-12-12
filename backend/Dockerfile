FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src src
RUN mvn -B package -DskipTests
FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core curl && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 his \
    && mkdir -p /app/data \
    && chown -R his /app
WORKDIR /app
COPY --from=build --chown=his /app/target/his-backend-1.0.0.jar app.jar
USER his
EXPOSE 8090 9091
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 CMD curl -fsS http://localhost:9091/actuator/health || exit 1
ENTRYPOINT ["java","-XX:MaxRAMPercentage=70.0","-XX:TieredStopAtLevel=1","-Dspring.jmx.enabled=false","-jar","app.jar"]
