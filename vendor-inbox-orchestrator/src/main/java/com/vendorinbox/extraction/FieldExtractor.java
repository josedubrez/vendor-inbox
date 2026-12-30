package com.vendorinbox.extraction;

import com.vendorinbox.domain.Enums.ContentFormat;
import com.vendorinbox.domain.Enums.DocType;
import com.vendorinbox.domain.Models.ExtractedFields;
import java.util.Map;

/** Extracts structured fields from a vendor payload in any supported format. */
public interface FieldExtractor {
    ExtractedFields extract(DocType type, String content, ContentFormat format, Map<String, String> metadata);
}
