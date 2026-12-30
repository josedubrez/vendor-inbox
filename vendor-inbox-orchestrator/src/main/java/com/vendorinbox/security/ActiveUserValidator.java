package com.vendorinbox.security;

import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

public class ActiveUserValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error STALE = new OAuth2Error("invalid_token",
            "The user is disabled or no longer matches the token", null);

    private final UserRepository users;

    public ActiveUserValidator(UserRepository users) {
        this.users = users;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        boolean current = users.findByEmail(jwt.getSubject())
                .filter(UserAccount::enabled)
                .filter(user -> user.role().name().equals(jwt.getClaimAsString("role")))
                .isPresent();
        return current ? OAuth2TokenValidatorResult.success() : OAuth2TokenValidatorResult.failure(STALE);
    }
}
