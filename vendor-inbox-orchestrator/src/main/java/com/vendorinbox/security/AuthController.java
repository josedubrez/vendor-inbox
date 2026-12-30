package com.vendorinbox.security;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(String email, String password) {}

    public record LoginResponse(String tokenType, String accessToken, long expiresInSeconds, UserView user) {}

    static final String INVALID_CREDENTIALS = "Email o contraseña incorrectos";
    static final String TOO_MANY_ATTEMPTS = "Demasiados intentos fallidos. Probá de nuevo en unos minutos";

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final TokenService tokens;
    private final LoginRateLimiter limiter;
    private final AppSecurityProperties properties;
    private final String placeholderHash;

    public AuthController(UserRepository users, PasswordEncoder encoder, TokenService tokens,
                          LoginRateLimiter limiter, AppSecurityProperties properties) {
        this.users = users;
        this.encoder = encoder;
        this.tokens = tokens;
        this.limiter = limiter;
        this.properties = properties;
        this.placeholderHash = encoder.encode("unknown-user-placeholder");
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody(required = false) LoginRequest request, HttpServletRequest http) {
        String email = request == null || request.email() == null ? "" : request.email().trim();
        String password = request == null || request.password() == null ? "" : request.password();
        String clientId = LoginRateLimiter.clientId(http.getRemoteAddr(), email);
        if (limiter.isLocked(clientId)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(ErrorBody.of(HttpStatus.TOO_MANY_REQUESTS, TOO_MANY_ATTEMPTS));
        }
        UserAccount user = users.findByEmail(email).filter(UserAccount::enabled).orElse(null);
        boolean matches = encoder.matches(password, user == null ? placeholderHash : user.passwordHash());
        if (user == null || !matches) {
            limiter.recordFailure(clientId);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ErrorBody.of(HttpStatus.UNAUTHORIZED, INVALID_CREDENTIALS));
        }
        limiter.reset(clientId);
        String token = tokens.issue(user);
        long expiresIn = tokens.expiresInSeconds();
        UserView view = new UserView(user.email(), user.displayName(), user.role().name());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, sessionCookie(token, Duration.ofSeconds(expiresIn)).toString())
                .body(new LoginResponse("Bearer", token, expiresIn, view));
    }

    @GetMapping("/me")
    public UserView me(@AuthenticationPrincipal Jwt jwt) {
        return new UserView(jwt.getSubject(), jwt.getClaimAsString("displayName"), jwt.getClaimAsString("role"));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, sessionCookie("", Duration.ZERO).toString())
                .build();
    }

    private ResponseCookie sessionCookie(String value, Duration maxAge) {
        return ResponseCookie.from(CookieBearerTokenResolver.COOKIE_NAME, value)
                .httpOnly(true)
                .secure(properties.cookieSecure())
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAge)
                .build();
    }
}
