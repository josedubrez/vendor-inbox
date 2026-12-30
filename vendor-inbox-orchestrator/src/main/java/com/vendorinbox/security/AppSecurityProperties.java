package com.vendorinbox.security;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("app.security")
public record AppSecurityProperties(
        String jwtSecret,
        @DefaultValue("1h") Duration tokenTtl,
        @DefaultValue("false") boolean cookieSecure,
        @DefaultValue("5") int loginMaxFailures,
        @DefaultValue("1m") Duration loginFailureWindow,
        @DefaultValue("5m") Duration loginLockout) {

    public static final int MIN_SECRET_BYTES = 32;

    public AppSecurityProperties {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException(
                    "JWT_SECRET must be at least " + MIN_SECRET_BYTES + " bytes long");
        }
    }
}
