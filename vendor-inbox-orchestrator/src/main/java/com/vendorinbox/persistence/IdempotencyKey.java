package com.vendorinbox.persistence;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

public final class IdempotencyKey {
    private IdempotencyKey() {}

    /** vendorId|docType|documentNumber when both hints exist; otherwise vendorId|content hash. */
    public static String of(String vendorId, String docType, String documentNumber, String content) {
        boolean hasIdentity = docType != null && !docType.isBlank() && documentNumber != null && !documentNumber.isBlank();
        String material = hasIdentity
                ? "ID|" + vendorId + "|" + docType.trim().toUpperCase() + "|" + documentNumber.trim()
                : "CONTENT|" + vendorId + "|" + content;
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(material.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
