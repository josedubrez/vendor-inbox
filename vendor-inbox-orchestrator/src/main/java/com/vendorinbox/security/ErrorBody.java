package com.vendorinbox.security;

import org.springframework.http.HttpStatus;

public record ErrorBody(int status, String error, String message) {

    public static ErrorBody of(HttpStatus status, String message) {
        return new ErrorBody(status.value(), status.getReasonPhrase(), message);
    }
}
