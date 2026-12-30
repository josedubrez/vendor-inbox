package com.vendorinbox.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

public class CsrfHeaderFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Vendor-Inbox-Csrf";
    private static final Set<String> UNSAFE_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final JsonErrorWriter errors;

    public CsrfHeaderFilter(JsonErrorWriter errors) {
        this.errors = errors;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (requiresHeader(request) && !"1".equals(request.getHeader(HEADER))) {
            errors.write(response, HttpStatus.FORBIDDEN, "Falta el encabezado " + HEADER);
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean requiresHeader(HttpServletRequest request) {
        return UNSAFE_METHODS.contains(request.getMethod())
                && !request.getRequestURI().equals("/api/auth/login")
                && CookieBearerTokenResolver.bearerToken(request) == null
                && CookieBearerTokenResolver.cookieToken(request) != null;
    }
}
