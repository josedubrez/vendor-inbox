package com.vendorinbox.security;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

@Component
public class LoginRateLimiter {

    private static final int SWEEP_THRESHOLD = 1000;

    private static final class Attempts {
        final Deque<Instant> failures = new ArrayDeque<>();
        Instant lockedUntil;
    }

    private final Map<String, Attempts> byClient = new ConcurrentHashMap<>();
    private final AppSecurityProperties properties;
    private final Clock clock;

    public LoginRateLimiter(AppSecurityProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public static String clientId(String ip, String email) {
        return ip + "|" + (email == null ? "" : email.trim().toLowerCase());
    }

    public boolean isLocked(String clientId) {
        Attempts attempts = byClient.get(clientId);
        if (attempts == null) {
            return false;
        }
        synchronized (attempts) {
            return attempts.lockedUntil != null && clock.instant().isBefore(attempts.lockedUntil);
        }
    }

    public void recordFailure(String clientId) {
        sweep();
        Instant now = clock.instant();
        Attempts attempts = byClient.computeIfAbsent(clientId, id -> new Attempts());
        synchronized (attempts) {
            if (attempts.lockedUntil != null && !now.isBefore(attempts.lockedUntil)) {
                attempts.lockedUntil = null;
                attempts.failures.clear();
            }
            Instant windowStart = now.minus(properties.loginFailureWindow());
            while (!attempts.failures.isEmpty() && attempts.failures.peekFirst().isBefore(windowStart)) {
                attempts.failures.pollFirst();
            }
            attempts.failures.addLast(now);
            if (attempts.failures.size() >= properties.loginMaxFailures()) {
                attempts.lockedUntil = now.plus(properties.loginLockout());
                attempts.failures.clear();
            }
        }
    }

    public void reset(String clientId) {
        byClient.remove(clientId);
    }

    private void sweep() {
        if (byClient.size() < SWEEP_THRESHOLD) {
            return;
        }
        Instant now = clock.instant();
        Instant windowStart = now.minus(properties.loginFailureWindow());
        byClient.entrySet().removeIf(e -> {
            Attempts a = e.getValue();
            synchronized (a) {
                boolean unlocked = a.lockedUntil == null || !now.isBefore(a.lockedUntil);
                boolean stale = a.failures.isEmpty() || a.failures.peekLast().isBefore(windowStart);
                return unlocked && stale;
            }
        });
    }
}
