package com.vendorinbox.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

class JwtSecretStartupTest {

    @Configuration
    @EnableConfigurationProperties(AppSecurityProperties.class)
    static class PropertiesOnly {
        @Bean
        Clock clock() {
            return Clock.systemUTC();
        }
    }

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withUserConfiguration(PropertiesOnly.class);

    @Test
    void secretShorterThan32BytesFailsStartup() {
        runner.withPropertyValues("app.security.jwt-secret=too-short").run(context -> {
            assertThat(context).hasFailed();
            assertThat(context.getStartupFailure()).hasRootCauseMessage("JWT_SECRET must be at least 32 bytes long");
        });
    }

    @Test
    void missingSecretFailsStartup() {
        runner.withPropertyValues("app.security.jwt-secret=").run(context -> assertThat(context).hasFailed());
    }

    @Test
    void secretOf32BytesStartsWithDefaults() {
        runner.withPropertyValues("app.security.jwt-secret=" + "x".repeat(32)).run(context -> {
            assertThat(context).hasNotFailed();
            AppSecurityProperties properties = context.getBean(AppSecurityProperties.class);
            assertThat(properties.loginMaxFailures()).isEqualTo(5);
            assertThat(properties.cookieSecure()).isFalse();
        });
    }
}
