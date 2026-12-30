package com.vendorinbox.security;

import java.util.UUID;

public record UserAccount(UUID id, String email, String displayName, String passwordHash, Role role,
                          boolean enabled) {}
