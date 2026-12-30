package com.vendorinbox.extraction;

import com.vendorinbox.domain.Enums.ContentFormat;
import java.util.Arrays;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;

/** Sniffs the payload format when the vendor does not declare it. */
public final class FormatDetector {

    private static final JsonMapper JSON = new JsonMapper();

    private FormatDetector() {}

    public static ContentFormat detect(String content) {
        String text = content == null ? "" : content.trim();
        if (text.isEmpty()) {
            return ContentFormat.TEXT;
        }
        if ((text.startsWith("{") || text.startsWith("[")) && isJson(text)) {
            return ContentFormat.JSON;
        }
        if (text.startsWith("<") && text.endsWith(">")) {
            return ContentFormat.XML;
        }
        return looksLikeCsv(text) ? ContentFormat.CSV : ContentFormat.TEXT;
    }

    private static boolean isJson(String text) {
        try {
            JSON.readTree(text);
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** At least two lines, and the first two share the same number (>= 1) of one delimiter. */
    private static boolean looksLikeCsv(String text) {
        List<String> lines = Arrays.stream(text.split("\\R")).filter(l -> !l.isBlank()).limit(2).toList();
        if (lines.size() < 2) {
            return false;
        }
        for (char delimiter : new char[] {',', ';', '\t'}) {
            long first = lines.get(0).chars().filter(c -> c == delimiter).count();
            long second = lines.get(1).chars().filter(c -> c == delimiter).count();
            if (first >= 1 && first == second) {
                return true;
            }
        }
        return false;
    }
}
