package com.vendorinbox.security;

public enum Role {
    ADMIN, ANALYST, VIEWER;

    public String authority() {
        return "ROLE_" + name();
    }
}
